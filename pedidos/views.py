import json
from rest_framework.views import APIView
from rest_framework.parsers import JSONParser, MultiPartParser, FormParser
from rest_framework.response import Response
from rest_framework import status, viewsets, filters
from rest_framework.permissions import IsAuthenticated

from .serializers import (
    PedidoCreateSerializer,
    PedidoOutSerializer,
    PedidoDetailSerializer,
    PedidoUpdateSerializer,
)
from pedidos.services import crear_pedido_y_alquiler, cancelar_pedido
from alquileres.serializers import AlquilerSerializer
from .models import Pedido


class PedidoCreateView(APIView):
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def post(self, request):
        data = request.data.copy()

        # "items" puede venir como string JSON desde form-data (OrderCreate usa FormData)
        if isinstance(data.get("items"), str):
            try:
                data["items"] = json.loads(data["items"])
            except Exception:
                return Response({"detail": "Formato inválido de 'items'."}, status=400)

        s = PedidoCreateSerializer(data=data)
        s.is_valid(raise_exception=True)

        ped, alq = crear_pedido_y_alquiler(
            cliente_id=s.validated_data["cliente_id"],
            items=s.validated_data["items"],
            fecha_hora_evento=s.validated_data["fecha_hora_evento"],
            fecha_hora_devolucion=s.validated_data["fecha_hora_devolucion"],
            senia=s.validated_data.get("senia"),
            forma_pago=s.validated_data.get("forma_pago"),
            comprobante_url=s.validated_data.get("comprobante_url"),
            comprobante_file=request.FILES.get("comprobante_file"),
        )

        return Response(
            {
                "pedido": PedidoDetailSerializer(ped).data,
                "alquiler": AlquilerSerializer(alq).data,
            },
            status=status.HTTP_201_CREATED,
        )


class PedidoCancelarView(APIView):
    def post(self, request, pk):
        ped = cancelar_pedido(pk)
        return Response(PedidoDetailSerializer(ped).data)


class PedidoViewSet(viewsets.ModelViewSet):
    """
    Rutas:
      GET    /api/pedidos/         -> listado resumido (PedidoOutSerializer)
      GET    /api/pedidos/:id/     -> detalle completo con items (PedidoDetailSerializer)
      PATCH  /api/pedidos/:id/     -> actualizar algunos campos (PedidoUpdateSerializer para validar)
      PUT    /api/pedidos/:id/     -> idem pero full (casi no lo vas a usar)
    NO exponemos DELETE acá.

    Importante:
    - Después de hacer PATCH/PUT devolvemos SIEMPRE el detalle completo,
      así el front refresca con todos los datos actualizados.
    """

    permission_classes = [IsAuthenticated]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    queryset = (
        Pedido.objects
        .select_related('cliente')
        .prefetch_related('detalles__producto')
        .order_by('-id')
    )

    filter_backends = [filters.OrderingFilter, filters.SearchFilter]
    ordering_fields = ['id','fecha_hora_evento','fecha_hora_devolucion','creado_en']
    search_fields = ['cliente__nombre','cliente__apellido','estado']

    def get_serializer_class(self):
        # Elegimos serializer según la acción DRF actual
        if self.action == 'retrieve':
            return PedidoDetailSerializer  # detalle con ítems
        elif self.action in ('update', 'partial_update'):
            return PedidoUpdateSerializer  # validar PATCH/PUT
        return PedidoOutSerializer        # lista / default

    # override update / partial_update para:
    # - validar con PedidoUpdateSerializer
    # - guardar
    # - devolver el PedidoDetailSerializer final
    def update(self, request, *args, **kwargs):
        return self._actualizar_y_devolver_detalle(request, partial=False, *args, **kwargs)

    def partial_update(self, request, *args, **kwargs):
        return self._actualizar_y_devolver_detalle(request, partial=True, *args, **kwargs)

    def _actualizar_y_devolver_detalle(self, request, partial, *args, **kwargs):
        instance = self.get_object()

        serializer = PedidoUpdateSerializer(
            instance,
            data=request.data,
            partial=partial,
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()

        # Después de guardar, devolvemos el detalle completo ya actualizado
        detalle = PedidoDetailSerializer(instance).data
        return Response(detalle, status=status.HTTP_200_OK)

    # IMPORTANTE: no exponemos destroy() para que no te lo puedan borrar por accidente
    def destroy(self, request, *args, **kwargs):
        return Response(
            {"detail": "Eliminar pedidos no está permitido."},
            status=status.HTTP_405_METHOD_NOT_ALLOWED
        )

