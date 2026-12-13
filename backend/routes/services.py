
import requests
import math

from datetime import datetime, timedelta

from weather.services import get_weather_batch
from risk_engine.services import calculate_weather_risk


NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"
OSRM_URL = "https://router.project-osrm.org/route/v1/driving"

ALLOWED_CHECKPOINT_INTERVALS = [10, 25, 50]


def geocode_location(place):
    """Convert a place name into latitude and longitude."""

    response = requests.get(
        NOMINATIM_URL,
        params={
            "q": place,
            "format": "jsonv2",
            "limit": 1,
        },
        headers={
            "User-Agent": "SpotterWeatherTruckRouting/1.0"
        },
        timeout=15,
    )

    response.raise_for_status()

    results = response.json()

    if not results:
        raise ValueError(f"Location not found: {place}")

    return {
        "name": results[0].get("display_name", place),
        "latitude": float(results[0]["lat"]),
        "longitude": float(results[0]["lon"]),
    }


def calculate_distance(lat1, lon1, lat2, lon2):
    """Calculate distance between two coordinates in miles."""

    earth_radius = 3958.8

    lat1 = math.radians(lat1)
    lat2 = math.radians(lat2)

    delta_lat = math.radians(lat2 - lat1)
    delta_lon = math.radians(lon2 - lon1)

    a = (
        math.sin(delta_lat / 2) ** 2
        + math.cos(lat1)
        * math.cos(lat2)
        * math.sin(delta_lon / 2) ** 2
    )

    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))

    return earth_radius * c


def get_checkpoint_indexes(coordinates, interval_miles=25):
    """Select route checkpoints at regular distance intervals."""

    if not coordinates:
        return []

    cumulative_distances = [0]
    total_distance = 0

    for index in range(1, len(coordinates)):
        lon1, lat1 = coordinates[index - 1]
        lon2, lat2 = coordinates[index]

        segment_distance = calculate_distance(
            lat1, lon1, lat2, lon2
        )

        total_distance += segment_distance
        cumulative_distances.append(total_distance)

    indexes = [0]
    target_distance = interval_miles

    while target_distance < total_distance:
        closest_index = min(
            range(1, len(cumulative_distances)),
            key=lambda i: abs(
                cumulative_distances[i] - target_distance
            )
        )

        if closest_index not in indexes:
            indexes.append(closest_index)

        target_distance += interval_miles

    last_index = len(coordinates) - 1

    if last_index not in indexes:
        indexes.append(last_index)

    return sorted(indexes)


def get_hourly_weather_at_arrival(weather, arrival_time):
    """Select the closest hourly forecast to checkpoint arrival."""

    hourly = weather.get("hourly", {})
    forecast_times = hourly.get("time", [])

    if not forecast_times:
        raise ValueError("Hourly weather forecast is unavailable.")

    arrival_time = arrival_time.replace(tzinfo=None)

    parsed_times = [
        datetime.fromisoformat(value).replace(tzinfo=None)
        for value in forecast_times
    ]

    # Do not use a forecast outside the available forecast period.
    if arrival_time < min(parsed_times) or arrival_time > max(parsed_times):
        raise ValueError(
            "The selected departure time or route arrival is outside "
            "the available weather forecast period. Please select a "
            "departure time within the next 48 hours."
        )

    closest_index = min(
        range(len(parsed_times)),
        key=lambda index: abs(
            parsed_times[index] - arrival_time
        )
    )

    def get_value(field):
        values = hourly.get(field, [])

        if closest_index < len(values):
            return values[closest_index]

        return 0

    return {
        "time": forecast_times[closest_index],
        "temperature_c": get_value("temperature_c"),
        "humidity_percent": get_value("humidity_percent"),
        "precipitation_mm": get_value("precipitation_mm"),
        "rain_mm": get_value("rain_mm"),
        "snowfall_mm": get_value("snowfall_mm"),
        "wind_speed_kmh": get_value("wind_speed_kmh"),
        "weather_code": get_value("weather_code")
    }


def get_route_weather(
    geometry,
    load_weight_lb,
    duration_seconds,
    interval_miles=25,
    departure_datetime=None
):
    """
    Fetch weather for all route checkpoints in one batch
    and calculate risk using estimated arrival forecasts.
    """

    coordinates = geometry.get("coordinates", [])

    if not coordinates:
        return []

    indexes = get_checkpoint_indexes(
        coordinates,
        interval_miles=interval_miles
    )

    total_distance = 0
    distances = [0]

    # Calculate cumulative route distance
    for index in range(1, len(coordinates)):

        lon1, lat1 = coordinates[index - 1]
        lon2, lat2 = coordinates[index]

        segment_distance = calculate_distance(
            lat1, lon1, lat2, lon2
        )

        total_distance += segment_distance
        distances.append(total_distance)

    if total_distance == 0:
        raise ValueError("Route distance is zero.")

    # Prepare all checkpoint locations
    locations = [
        (coordinates[index][1], coordinates[index][0])
        for index in indexes
    ]

    print(
        f"Fetching weather for {len(locations)} checkpoints in one batch..."
    )

    # One batch API request instead of separate requests
    weather_results = get_weather_batch(locations)

    if len(weather_results) != len(indexes):
        raise ValueError("Weather data missing for route checkpoints.")

    # Use selected departure time.
    # If no time was provided, use the origin weather time.
    if departure_datetime:

        if isinstance(departure_datetime, str):
            departure_time = datetime.fromisoformat(
                departure_datetime
            )
        else:
            departure_time = departure_datetime

        departure_time = departure_time.replace(tzinfo=None)

    else:
        first_weather = weather_results[0]

        departure_time = datetime.fromisoformat(
            first_weather["time"]
        ).replace(tzinfo=None)

    weather_points = []

    for position, index in enumerate(indexes):

        longitude, latitude = coordinates[index]

        weather = weather_results[position]

        # Calculate estimated arrival time
        distance_fraction = distances[index] / total_distance

        travel_seconds = duration_seconds * distance_fraction

        arrival_time = departure_time + timedelta(
            seconds=travel_seconds
        )

        # Select forecast closest to arrival
        arrival_weather = get_hourly_weather_at_arrival(
            weather,
            arrival_time
        )
        
        # Calculate weather risk
        risk = calculate_weather_risk(
            arrival_weather,
            load_weight_lb
        )
       

        # Checkpoint names
        if index == 0:
            checkpoint_name = "start"

        elif index == len(coordinates) - 1:
            checkpoint_name = "end"

        else:
            checkpoint_number = len(weather_points)
            checkpoint_name = f"checkpoint_{checkpoint_number}"

        weather_points.append({
            "checkpoint": checkpoint_name,
            "latitude": latitude,
            "longitude": longitude,
            "distance_from_start_miles": round(
                distances[index], 2
            ),
            "estimated_arrival": arrival_time.isoformat(),
            "forecast_used": arrival_weather,
            "weather": weather,
            "risk": risk
        })

    return weather_points


def calculate_route_risk_summary(route):
    """Calculate distance-weighted route-level weather risk."""

    checkpoints = route.get("weather", [])

    severe_miles = 0
    high_miles = 0
    no_travel_miles = 0

    total_weighted_risk = 0
    total_distance = 0

    for index in range(len(checkpoints) - 1):

        point = checkpoints[index]
        next_point = checkpoints[index + 1]

        risk = point.get("risk", {})
        risk_level = risk.get("risk_level", "Low")
        risk_score = risk.get("risk_score", 0)

        segment_miles = (
            next_point["distance_from_start_miles"]
            - point["distance_from_start_miles"]
        )

        if segment_miles <= 0:
            continue

        total_distance += segment_miles
        total_weighted_risk += risk_score * segment_miles

        if risk_level == "No Travel":
            no_travel_miles += segment_miles

        elif risk_level == "Severe":
            severe_miles += segment_miles

        elif risk_level == "High":
            high_miles += segment_miles

    average_risk = (
        total_weighted_risk / total_distance
        if total_distance > 0 else 0
    )

    return {
        "severe_miles": round(severe_miles, 2),
        "high_miles": round(high_miles, 2),
        "no_travel_miles": round(no_travel_miles, 2),
        "average_risk_score": round(average_risk, 2)
    }


def generate_routes(
    origin,
    destination,
    load_weight_lb=0,
    checkpoint_interval_miles=25,
    departure_datetime=None
):
    """Generate alternative driving routes with weather risk."""

    # Validate checkpoint interval
    if checkpoint_interval_miles not in ALLOWED_CHECKPOINT_INTERVALS:
        raise ValueError(
            "Checkpoint interval must be 10, 25 or 50 miles."
        )

    # Validate departure date and time
    if departure_datetime:

        try:
            if isinstance(departure_datetime, str):
                departure_datetime = datetime.fromisoformat(
                    departure_datetime
                )

            departure_datetime = departure_datetime.replace(
                tzinfo=None
            )

        except (ValueError, TypeError):
            raise ValueError(
                "Invalid departure date or time."
            )

    print("Starting origin geocoding...")

    start = geocode_location(origin)

    print("Starting destination geocoding...")

    end = geocode_location(destination)

    coordinates = (
        f"{start['longitude']},{start['latitude']};"
        f"{end['longitude']},{end['latitude']}"
    )

    print("Calling OSRM routing API...")

    response = requests.get(
        f"{OSRM_URL}/{coordinates}",
        params={
            "alternatives": 3,
            "overview": "full",
            "geometries": "geojson",
            "steps": "false",
        },
        timeout=30,
    )

    response.raise_for_status()

    data = response.json()

    if data.get("code") != "Ok":
        raise ValueError(
            data.get("message", "Route generation failed")
        )

    routes = []

    for index, route in enumerate(data.get("routes", []), start=1):

        geometry = route["geometry"]
        duration_seconds = route["duration"]

        route_weather = get_route_weather(
            geometry,
            load_weight_lb,
            duration_seconds,
            interval_miles=checkpoint_interval_miles,
            departure_datetime=departure_datetime
        )

        routes.append({
            "route_id": index,
            "distance_miles": round(
                route["distance"] / 1609.344, 2
            ),
            "duration_minutes": round(
                duration_seconds / 60, 2
            ),
            "geometry": geometry,
            "weather": route_weather,
            "checkpoint_interval_miles": checkpoint_interval_miles
        })

    if not routes:
        raise ValueError("No routes found")

    # Calculate risk summary for every route
    for route in routes:
        route.update(calculate_route_risk_summary(route))

    # Rank routes by safety first, then travel time
    routes.sort(
        key=lambda route: (
            route["no_travel_miles"],
            route["severe_miles"],
            route["high_miles"],
            route["average_risk_score"],
            route["duration_minutes"]
        )
    )

    # Mark the safest route as recommended
    recommended_route_id = routes[0]["route_id"]

    for route in routes:

        route["recommended"] = (
            route["route_id"] == recommended_route_id
        )

        if route["recommended"]:
            route["recommendation_reason"] = (
                "Recommended because this route has the best "
                "weather safety ranking, considering No Travel "
                "miles, Severe miles, High miles, average risk "
                "and travel time."
            )

        else:
            route["recommendation_reason"] = (
                "Not selected because another route has a "
                "better overall safety and travel-time ranking."
            )

    return {
        "origin": start,
        "destination": end,
        "routes_count": len(routes),
        "checkpoint_interval_miles": checkpoint_interval_miles,
        "departure_datetime": (
            departure_datetime.isoformat()
            if departure_datetime else None
        ),
        "routes": routes,
    }
