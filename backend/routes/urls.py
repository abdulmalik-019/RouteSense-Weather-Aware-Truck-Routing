from django.urls import path
from . import views

urlpatterns = [
    path('test/', views.test_api, name='test_api'),
    path('generate/', views.generate_route_api, name='generate_routes'),
]

