# dashboard/urls.py
from django.urls import path
from .views import MetricsSummaryView, RecentActivityView

urlpatterns = [
    path('metrics/summary/', MetricsSummaryView.as_view(), name='metrics-summary'),
    path('activity/recent/', RecentActivityView.as_view(), name='activity-recent'),
]
