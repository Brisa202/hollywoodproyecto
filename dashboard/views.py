# dashboard/views.py
from django.utils import timezone
from django.db.models import Sum
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from pedidos.models import Pedido

class MetricsSummaryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        now = timezone.now()
        year, month = now.year, now.month

        # 💰 Ingresos del mes (confirmados/entregados)
        ingresos_mes = Pedido.objects.filter(
            estado__in=["confirmado", "entregado"],
            fecha_hora_evento__year=year,
            fecha_hora_evento__month=month,
        ).aggregate(total=Sum("total"))["total"] or 0

        # 📦 Alquileres (TOTAL, no activos)
        alquileres_total = 0
        try:
            from alquileres.models import Alquiler
            alquileres_total = Alquiler.objects.all().count()
        except Exception:
            pass

        # ⏳ Pedidos pendientes
        pedidos_pendientes = Pedido.objects.filter(estado="pendiente").count()

        # ⚠️ Incidentes ABIERTOS
        incidentes_abiertos = 0
        try:
            from incidentes.models import Incidente
            incidentes_abiertos = Incidente.objects.filter(estado="abierto").count()
        except Exception:
            pass

        return Response({
            "ingresos_mes": f"${ingresos_mes:,.2f}",
            "alquileres_total": alquileres_total,
            "pedidos_pendientes": pedidos_pendientes,
            "incidentes_abiertos": incidentes_abiertos,
        })


class RecentActivityView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        items = []

        # 🧾 Últimos pedidos
        for p in Pedido.objects.order_by('-id')[:6]:
            tone = "ok" if p.estado in ("confirmado", "entregado") else \
                   "warn" if p.estado == "pendiente" else "muted"

            dt = getattr(p, "fecha_hora_evento", None)
            time_txt = "—"
            if dt:
                time_txt = timezone.localtime(dt).strftime("%d/%m %H:%M")

            items.append({
                "tone": tone,
                "title": "Nuevo pedido" if p.estado == "pendiente" else "Pedido actualizado",
                "ref": f"#PO{p.id:05d}",
                "time": time_txt,
                "amount": f"${(p.total or 0):,.2f}",
                "badge": None,
                "ts": dt or timezone.now(),
            })

        # ⚠️ Últimos incidentes (si existe el app)
        try:
            from incidentes.models import Incidente
            for inc in Incidente.objects.order_by('-id')[:4]:
                dt = getattr(inc, "created_at", None) or timezone.now()
                items.append({
                    "tone": "warn" if getattr(inc, "estado", "") in ("abierto", "en_proceso") else "ok",
                    "title": "Incidente reportado",
                    "ref": f"#A{inc.id:04d}",
                    "time": timezone.localtime(dt).strftime("%d/%m %H:%M"),
                    "amount": None,
                    "badge": "Alta prioridad" if getattr(inc, "prioridad", "") == "alta" else None,
                    "ts": dt,
                })
        except Exception:
            pass

        # Ordena por fecha desc y recorta a 10
        items.sort(key=lambda x: x["ts"], reverse=True)
        items = [{k: v for k, v in it.items() if k != "ts"} for it in items[:10]]

        return Response({"items": items})



