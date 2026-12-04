from django.urls import path

from ops_monitoring.views import AdminMonitoringCollectView, AdminMonitoringDashboardView

urlpatterns = [
    path("admin/monitoring/dashboard/", AdminMonitoringDashboardView.as_view()),
    path("admin/monitoring/collect/", AdminMonitoringCollectView.as_view()),
]