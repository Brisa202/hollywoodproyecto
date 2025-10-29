from django.contrib import admin
from .models import Pedido, DetPedido

class DetPedidoInline(admin.TabularInline):
    model = DetPedido
    extra = 1

@admin.register(Pedido)
class PedidoAdmin(admin.ModelAdmin):
    list_display = ("id", "cliente", "estado", "fecha_hora_evento", "fecha_hora_devolucion", "total", "senia")
    list_filter = ("estado", "fecha_hora_evento")
    search_fields = ("cliente__nombre", "cliente__apellido")
    inlines = [DetPedidoInline]
    readonly_fields = ("total",)

