# alquileres/serializers.py
from rest_framework import serializers
from .models import Alquiler, DetAlquiler

class DetAlquilerSerializer(serializers.ModelSerializer):
    producto_nombre = serializers.CharField(source='producto.nombre', read_only=True)

    class Meta:
        model = DetAlquiler
        fields = ('id', 'producto', 'producto_nombre', 'cantidad', 'precio_unit')

class AlquilerSerializer(serializers.ModelSerializer):
    items = DetAlquilerSerializer(many=True, read_only=True)

    class Meta:
        model = Alquiler
        fields = ('id', 'estado', 'cliente', 'cliente_fk', 'pedido', 'creado_en', 'items')


