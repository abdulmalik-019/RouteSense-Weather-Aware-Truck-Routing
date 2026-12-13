
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status

from .services import get_weather

import requests

@api_view(['GET'])
def weather_api(request):

    latitude = request.query_params.get("latitude")
    longitude = request.query_params.get("longitude")

    if latitude is None or longitude is None:
        return Response({
            "success": False,
            "message": "Latitude and longitude are required."
        }, status=status.HTTP_400_BAD_REQUEST)

    try:
        latitude = float(latitude)
        longitude = float(longitude)

        if not (-90 <= latitude <= 90):
            raise ValueError("Invalid latitude")

        if not (-180 <= longitude <= 180):
            raise ValueError("Invalid longitude")

        result = get_weather(latitude, longitude)

        return Response({
            "success": True,
            **result
        })

    except ValueError as error:
        return Response({
            "success": False,
            "message": str(error)
        }, status=status.HTTP_400_BAD_REQUEST)

    except requests.RequestException:
        return Response({
            "success": False,
            "message": "Weather service is unavailable."
        }, status=status.HTTP_502_BAD_GATEWAY)


from rest_framework.decorators import api_view
from rest_framework.response import Response


@api_view(['GET'])
def weather_test(request):
    return Response({
        "success": True,
        "message": "Weather API is working!"
    })


import requests

from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status

from .services import get_weather


@api_view(['GET'])
def weather_api(request):

    latitude = request.query_params.get("latitude")
    longitude = request.query_params.get("longitude")

    if latitude is None or longitude is None:
        return Response(
            {
                "success": False,
                "message": "Latitude and longitude are required."
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    try:
        latitude = float(latitude)
        longitude = float(longitude)

        if not (-90 <= latitude <= 90):
            raise ValueError("Latitude must be between -90 and 90.")

        if not (-180 <= longitude <= 180):
            raise ValueError("Longitude must be between -180 and 180.")

        result = get_weather(latitude, longitude)

        return Response(result)

    except ValueError as error:
        return Response(
            {
                "success": False,
                "message": str(error)
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    except requests.RequestException:
        return Response(
            {
                "success": False,
                "message": "Weather service is currently unavailable."
            },
            status=status.HTTP_502_BAD_GATEWAY
        )
