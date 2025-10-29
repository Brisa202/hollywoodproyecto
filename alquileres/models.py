from django.db import models
from clientes.models import Cliente
from productos.models import Producto
from pedidos.models import Pedido

class Alquiler(models.Model):
    ESTADOS = (
        ('pendiente',  'pendiente'),
        ('confirmado', 'confirmado'),
        ('cancelado',  'cancelado'),
        ('entregado',  'entregado'),
    )

    # 👇 Nuevos enlaces
    pedido = models.OneToOneField(
        Pedido, on_delete=models.CASCADE,
        related_name='alquiler', null=True, blank=True
    )
    cliente_fk = models.ForeignKey(
        Cliente, on_delete=models.PROTECT,
        null=True, blank=True, related_name='alquileres'
    )

    # Campo que ya tenías
    cliente   = models.CharField(max_length=200, blank=True)
    estado    = models.CharField(max_length=20, choices=ESTADOS, default='pendiente')
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-creado_en', 'id']

    def __str__(self):
        return f'Alquiler #{self.pk}'


class DetAlquiler(models.Model):
    alquiler    = models.ForeignKey(Alquiler, on_delete=models.CASCADE, related_name='items')
    producto    = models.ForeignKey(Producto, on_delete=models.PROTECT)
    cantidad    = models.PositiveIntegerField()
    precio_unit = models.DecimalField(max_digits=10, decimal_places=2)

    def __str__(self):
        return f'#{self.pk} · {self.producto} x{self.cantidad}'


# ===== Contable dentro de alquileres =====

class Cargo(models.Model):
    ORIGENES = (('incidente', 'Incidente'), ('otro', 'Otro'))

    pedido = models.ForeignKey(Pedido, on_delete=models.PROTECT, related_name='cargos')
    origen = models.CharField(max_length=20, choices=ORIGENES, default='incidente')
    descripcion = models.CharField(max_length=255, blank=True)
    monto = models.DecimalField(max_digits=12, decimal_places=2)
    creado_en = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Cargo #{self.pk} ${self.monto}"


class Pago(models.Model):
    METODOS = (
        ('efectivo','Efectivo'),
        ('transferencia','Transferencia'),
        ('tarjeta','Tarjeta'),
    )

    pedido = models.ForeignKey(Pedido, on_delete=models.PROTECT, related_name='pagos')
    monto = models.DecimalField(max_digits=12, decimal_places=2)
    metodo = models.CharField(max_length=20, choices=METODOS)

    comprobante_url  = models.URLField(blank=True)
    comprobante_file = models.ImageField(upload_to='comprobantes/', null=True, blank=True)
    creado_en = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Pago #{self.pk} ${self.monto} ({self.metodo})"

