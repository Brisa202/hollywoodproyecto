# alquileres/views.py
from rest_framework import viewsets, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView             # 👈 FALTABA
from django.db.models import Count

from .models import Alquiler, DetAlquiler
from .serializers import AlquilerSerializer, DetAlquilerSerializer
from pedidos.services import entregar_alquiler       # 👈 FALTABA

class AlquilerViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = AlquilerSerializer

    def get_queryset(self):
        qs = (Alquiler.objects
              .annotate(items_count=Count('items'))
              .prefetch_related('items__producto')
              .order_by('-creado_en'))
        estado = self.request.query_params.get('estado')
        if estado:
            qs = qs.filter(estado=estado)
        return qs

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        from incidentes.models import Incidente
        hay_abiertos = Incidente.objects.filter(
            det_alquiler__alquiler=instance,
            estado_incidente='abierto'
        ).exists()
        if hay_abiertos:
            return Response(
                {"detail": "No puede borrarse: existen incidentes abiertos."},
                status=status.HTTP_409_CONFLICT
            )
        return super().destroy(request, *args, **kwargs)

class DetAlquilerViewSet(viewsets.ModelViewSet):
    queryset = DetAlquiler.objects.select_related('alquiler', 'producto')
    serializer_class = DetAlquilerSerializer
    permission_classes = [IsAuthenticated]


# ---- Vista suelta para ENTREGAR ----
class AlquilerEntregarView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        alq = entregar_alquiler(pk)  # descuenta stock y libera reservas
        return Response(AlquilerSerializer(alq).data, status=status.HTTP_200_OK)
