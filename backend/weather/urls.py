from django.urls import path
from . import views

urlpatterns = [
     path('test/', views.weather_test, name='weather_test'),
     path('current/', views.weather_api, name='weather_api'),
]
