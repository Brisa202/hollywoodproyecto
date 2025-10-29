# incidentes/views.py
from rest_framework import viewsets, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from .models import Incidente
from .serializers import IncidenteSerializer

class IncidenteViewSet(viewsets.ModelViewSet):
    serializer_class = IncidenteSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        qs = Incidente.objects.all()
        estado = self.request.query_params.get('estado')
        if estado:
            qs = qs.filter(estado_incidente=estado)
        return qs

    def destroy(self, request, *args, **kwargs):
        incidente = self.get_object()

        # ✅ Solo permitir borrar si está RESUELTO
        if incidente.estado_incidente != 'resuelto':
            return Response(
                {"detail": "No se puede eliminar un incidente que no está resuelto."},
                status=status.HTTP_400_BAD_REQUEST
            )

        incidente.delete()
        # 204 No Content: sin body
        return Response(status=status.HTTP_204_NO_CONTENT)



