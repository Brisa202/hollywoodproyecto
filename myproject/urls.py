# myproject/urls.py
from django.contrib import admin
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView

# Auth / Perfil
from accounts.auth import EmailOrUsernameTokenObtainPairView
from accounts.views import PerfilUsuarioAPIView

# ViewSets (router)
from empleados.views import EmpleadoViewSet
from productos.views import ProductoViewSet
from incidentes.views import IncidenteViewSet
from clientes.views import ClienteViewSet
from alquileres.views import AlquilerViewSet, DetAlquilerViewSet

# Endpoints negocio (acciones específicas)
from pedidos.views import PedidoCreateView, PedidoCancelarView, PedidoViewSet
from alquileres.views import AlquilerEntregarView

router = DefaultRouter()
router.register(r'gestion-empleados', EmpleadoViewSet, basename='empleado')
router.register(r'productos', ProductoViewSet, basename='producto')
router.register(r'incidentes', IncidenteViewSet, basename='incidente')
router.register(r'alquileres', AlquilerViewSet, basename='alquiler')
router.register(r'det-alquileres', DetAlquilerViewSet, basename='detalquiler')
router.register(r'clientes', ClienteViewSet, basename='cliente')
router.register(r'pedidos', PedidoViewSet, basename='pedido')

urlpatterns = [
    path('admin/', admin.site.urls),

    # Auth (JWT)
    path('api/token/', EmailOrUsernameTokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('api/token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),

    # Perfil
    path('api/perfil/', PerfilUsuarioAPIView.as_view(), name='perfil_usuario'),

    # ---- Endpoints de negocio ----
    # Pedidos
    path('api/pedidos/crear/', PedidoCreateView.as_view(), name='pedido-crear'),
    path('api/pedidos/<int:pk>/cancelar/', PedidoCancelarView.as_view(), name='pedido-cancelar'),

    # Alquileres (operación de entrega)
    path('api/alquileres/<int:pk>/entregar/', AlquilerEntregarView.as_view(), name='alquiler-entregar'),

    # Colecciones registradas en router
    path('api/', include(router.urls)),

    # Dashboard (usa dashboard/urls.py para metrics y recent)
    path('api/', include('dashboard.urls')),
]
