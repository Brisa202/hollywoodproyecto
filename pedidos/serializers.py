from rest_framework import serializers
from .models import Pedido, DetPedido

class ItemPedidoSerializer(serializers.Serializer):
    producto_id = serializers.IntegerField()
    cantidad    = serializers.IntegerField(min_value=1)


class PedidoCreateSerializer(serializers.Serializer):
    cliente_id  = serializers.IntegerField()
    items       = ItemPedidoSerializer(many=True)
    fecha_hora_evento     = serializers.DateTimeField()
    fecha_hora_devolucion = serializers.DateTimeField()
    senia       = serializers.DecimalField(max_digits=12, decimal_places=2, required=False, default=0)
    forma_pago  = serializers.ChoiceField(
        choices=[
            ('efectivo','Efectivo'),
            ('transferencia','Transferencia'),
            ('tarjeta','Tarjeta')
        ],
        required=False,
        allow_null=True
    )
    comprobante_url = serializers.URLField(required=False, allow_blank=True)


# 🔹 Detalle de cada ítem del pedido
class DetPedidoOutSerializer(serializers.ModelSerializer):
    producto_nombre = serializers.CharField(source='producto.nombre', read_only=True)
    subtotal = serializers.SerializerMethodField()

    class Meta:
        model = DetPedido
        fields = (
            'id',
            'producto',          # id del producto
            'producto_nombre',   # nombre legible
            'cantidad',
            'precio_unit',
            'subtotal',
        )

    def get_subtotal(self, obj):
        return obj.cantidad * obj.precio_unit


# 🔹 Serializer "liviano" para listar pedidos
class PedidoOutSerializer(serializers.ModelSerializer):
    cliente_nombre = serializers.SerializerMethodField()

    class Meta:
        model = Pedido
        fields = (
            "id",
            "cliente",            # id cliente
            "cliente_nombre",     # extra para mostrar en tabla
            "estado",
            "fecha_hora_evento",
            "fecha_hora_devolucion",
            "total",
            "senia",
            "forma_pago",
        )

    def get_cliente_nombre(self, obj):
        try:
            return f"{obj.cliente.nombre} {obj.cliente.apellido}".strip()
        except AttributeError:
            return ""


# 🔹 Serializer COMPLETO para ver un pedido puntual (detalle)
class PedidoDetailSerializer(serializers.ModelSerializer):
    cliente_nombre = serializers.SerializerMethodField()
    detalles = DetPedidoOutSerializer(many=True, read_only=True)
    saldo = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)

    class Meta:
        model = Pedido
        fields = (
            "id",
            "estado",
            "cliente",            # id
            "cliente_nombre",     # nombre legible
            "fecha_hora_evento",
            "fecha_hora_devolucion",
            "total",
            "senia",
            "forma_pago",
            "comprobante_url",
            "comprobante_file",
            "detalles",           # 👈 productos alquilados
            "saldo",              # propiedad @property del modelo
            "creado_en",
        )

    def get_cliente_nombre(self, obj):
        try:
            return f"{obj.cliente.nombre} {obj.cliente.apellido}".strip()
        except AttributeError:
            return ""


# 🔹 Serializer para EDITAR (PATCH / PUT)
#
# Este define QUÉ campos se pueden actualizar desde la pantalla "Editar pedido".
# Importante:
# - No dejamos editar cliente ni los items por ahora.
# - Validamos que la devolución sea posterior al evento.
#
class PedidoUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Pedido
        fields = (
            "estado",
            "fecha_hora_evento",
            "fecha_hora_devolucion",
            "senia",
            "forma_pago",
            "comprobante_url",
            "comprobante_file",
        )
        extra_kwargs = {
            "estado": {"required": False},
            "fecha_hora_evento": {"required": False},
            "fecha_hora_devolucion": {"required": False},
            "senia": {"required": False},
            "forma_pago": {"required": False},
            "comprobante_url": {"required": False},
            "comprobante_file": {"required": False},
        }

    def validate(self, attrs):
        """
        Si se actualizan fechas, chequeamos que devolución > evento.
        Si solo viene una, usamos la otra del instance.
        """
        instance = getattr(self, 'instance', None)

        ev  = attrs.get("fecha_hora_evento", None)
        dev = attrs.get("fecha_hora_devolucion", None)

        if instance:
            if ev is None:
                ev = instance.fecha_hora_evento
            if dev is None:
                dev = instance.fecha_hora_devolucion

        if ev and dev and dev <= ev:
            raise serializers.ValidationError({
                "fecha_hora_devolucion": "La devolución debe ser posterior al evento."
            })

        # validación de seña no negativa
        senia_val = attrs.get("senia", None)
        if senia_val is not None and senia_val < 0:
            raise serializers.ValidationError({
                "senia": "La seña no puede ser negativa."
            })

        return attrs
