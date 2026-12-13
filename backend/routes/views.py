
from datetime import datetime

from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status

from .services import generate_routes
import requests


@api_view(['GET'])
def test_api(request):
    return Response({
        "success": True,
        "message": "Weather-Aware Truck Routing API is working!",
        "project": "Spotter AI Assessment"
    })


@api_view(['POST'])
def generate_route_api(request):

    origin = request.data.get("origin")
    destination = request.data.get("destination")

    load_weight = request.data.get("load_weight_lb", 0)

    checkpoint_interval = request.data.get(
        "checkpoint_interval_miles", 25
    )

    departure_datetime = request.data.get("departure_datetime")

    if not origin or not destination:
        return Response(
            {
                "success": False,
                "message": "Origin and destination are required."
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    # Validate load weight
    try:
        load_weight = float(load_weight)

        if load_weight < 0:
            raise ValueError

    except (TypeError, ValueError):
        return Response(
            {
                "success": False,
                "message": "Load weight must be a valid non-negative number in pounds."
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    # Validate checkpoint interval
    try:
        checkpoint_interval = int(checkpoint_interval)

        if checkpoint_interval not in [10, 25, 50]:
            raise ValueError

    except (TypeError, ValueError):
        return Response(
            {
                "success": False,
                "message": "Checkpoint interval must be 10, 25 or 50 miles."
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    # Validate departure date and time
    if not departure_datetime:
        return Response(
            {
                "success": False,
                "message": "Departure date and time are required."
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    try:
        departure_datetime = datetime.fromisoformat(
            departure_datetime
        )

        if departure_datetime.tzinfo is not None:
            raise ValueError

    except (TypeError, ValueError):
        return Response(
            {
                "success": False,
                "message": "Invalid departure date and time."
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    try:
        print("ROUTE GENERATION STARTED")
         
        print("CALLING GENERATE ROUTES")
        result = generate_routes(
            origin,
            destination,
            load_weight,
            checkpoint_interval,
            departure_datetime
        )

        return Response({
            "success": True,
            "message": "Routes generated successfully.",
            **result
        })

    except ValueError as error:
        return Response(
            {
                "success": False,
                "message": str(error)
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    except requests.RequestException as error:
     print("External API Error:", repr(error))
    print("Error Type:", type(error).__name__)

    if getattr(error, "response", None) is not None:
        print("Status Code:", error.response.status_code)
        print("Response Body:", error.response.text)

    return Response(
            {
                "success": False,
                "message": "External API service is unavailable."
            },
            status=status.HTTP_502_BAD_GATEWAY
        )
