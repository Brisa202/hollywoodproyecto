from django.db import models
from decimal import Decimal
from clientes.models import Cliente
from productos.models import Producto

class Pedido(models.Model):
    ESTADOS = (
        ('pendiente', 'pendiente'),
        ('confirmado', 'confirmado'),
        ('cancelado', 'cancelado'),
        ('entregado', 'entregado'),
    )

    cliente = models.ForeignKey(Cliente, on_delete=models.PROTECT, related_name='pedidos')
    estado  = models.CharField(max_length=20, choices=ESTADOS, default='pendiente')

    # Fechas del evento (si las querés obligatorias, quita null/blank)
    fecha_hora_evento     = models.DateTimeField(null=True, blank=True)
    fecha_hora_devolucion = models.DateTimeField(null=True, blank=True)

    # Económicos
    total = models.DecimalField(max_digits=12, decimal_places=2, default=0)  # Σ(detalles)
    senia = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    forma_pago = models.CharField(max_length=40, blank=True)

    # Comprobantes
    comprobante_url  = models.URLField(blank=True)
    comprobante_file = models.ImageField(upload_to='comprobantes/', null=True, blank=True)

    # 👇 NUEVO: para “select” de productos (usa la tabla intermedia DetPedido)
    productos = models.ManyToManyField(
        Producto, through='DetPedido', related_name='pedidos', blank=True
    )

    creado_en = models.DateTimeField(auto_now_add=True)

    # Totales derivados (cargos/pagos los aporta la app alquileres si los agregamos más adelante)
    @property
    def total_cargos(self):
        return sum((c.monto for c in getattr(self, 'cargos', []).all()), Decimal('0'))

    @property
    def total_pagos(self):
        return sum((p.monto for p in getattr(self, 'pagos', []).all()), Decimal('0'))

    @property
    def saldo(self):
        # saldo = total + cargos - (seña + pagos)
        return max(self.total + self.total_cargos - (self.senia + self.total_pagos), Decimal('0'))

    def __str__(self):
        return f"Pedido #{self.pk} — {self.cliente}"

class DetPedido(models.Model):
    pedido      = models.ForeignKey(Pedido, on_delete=models.CASCADE, related_name='detalles')
    producto    = models.ForeignKey(Producto, on_delete=models.PROTECT)
    cantidad    = models.PositiveIntegerField()
    precio_unit = models.DecimalField(max_digits=10, decimal_places=2)  # se “congela” aquí

    @property
    def subtotal(self):
        return self.cantidad * self.precio_unit

    def __str__(self):
        return f"DetPedido #{self.pk} ({self.producto}) x{self.cantidad}"
