from django.contrib import admin
from .models import Alquiler, DetAlquiler, Cargo, Pago

class DetAlquilerInline(admin.TabularInline):
    model = DetAlquiler
    extra = 0
    readonly_fields = ("producto", "cantidad", "precio_unit")

@admin.register(Alquiler)
class AlquilerAdmin(admin.ModelAdmin):
    list_display = ("id", "estado", "cliente", "cliente_fk", "pedido", "creado_en")
    list_filter = ("estado",)
    inlines = [DetAlquilerInline]

@admin.register(Cargo)
class CargoAdmin(admin.ModelAdmin):
    list_display = ("id", "pedido", "origen", "monto", "creado_en")
    list_filter = ("origen",)

@admin.register(Pago)
class PagoAdmin(admin.ModelAdmin):
    list_display = ("id", "pedido", "metodo", "monto", "creado_en")
    list_filter = ("metodo",)

