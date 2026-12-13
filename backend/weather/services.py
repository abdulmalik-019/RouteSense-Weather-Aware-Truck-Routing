
import requests
import time


WEATHER_API_URL = "https://api.open-meteo.com/v1/forecast"


def format_weather_data(data, latitude, longitude):
    """Convert Open-Meteo response into our project format."""

    current = data.get("current", {})
    hourly = data.get("hourly", {})

    return {
        "success": True,
        "location": {
            "latitude": latitude,
            "longitude": longitude
        },

        "time": current.get("time"),
        "temperature_c": current.get("temperature_2m"),
        "humidity_percent": current.get("relative_humidity_2m"),
        "precipitation_mm": current.get("precipitation"),
        "rain_mm": current.get("rain"),
        "snowfall_mm": (current.get("snowfall") or 0) * 10,
        "wind_speed_kmh": current.get("wind_speed_10m"),
        "weather_code": current.get("weather_code"),

        "hourly": {
            "time": hourly.get("time", []),
            "temperature_c": hourly.get("temperature_2m", []),
            "humidity_percent": hourly.get("relative_humidity_2m", []),
            "precipitation_mm": hourly.get("precipitation", []),
            "rain_mm": hourly.get("rain", []),
            "snowfall_mm": [
                (value or 0) * 10
                for value in hourly.get("snowfall", [])
            ],
            "wind_speed_kmh": hourly.get("wind_speed_10m", []),
            "weather_code": hourly.get("weather_code", [])
        }
    }


def get_weather_batch(locations):
    """
    Fetch weather for multiple locations in one API request.

    locations format:
    [
        (latitude, longitude),
        (latitude, longitude)
    ]
    """

    if not locations:
        return []

    latitudes = ",".join(
        str(latitude) for latitude, longitude in locations
    )

    longitudes = ",".join(
        str(longitude) for latitude, longitude in locations
    )

    params = {
        "latitude": latitudes,
        "longitude": longitudes,

        "current": [
            "temperature_2m",
            "relative_humidity_2m",
            "precipitation",
            "rain",
            "snowfall",
            "wind_speed_10m",
            "weather_code"
        ],

        "hourly": [
            "temperature_2m",
            "relative_humidity_2m",
            "precipitation",
            "rain",
            "snowfall",
            "wind_speed_10m",
            "weather_code"
        ],

        "forecast_days": 2,
        "timezone": "auto"
    }

    response = None

    for attempt in range(2):
        try:
            print(
                f"Batch weather API attempt: {attempt + 1}/2 "
                f"for {len(locations)} locations"
            )

            response = requests.get(
                WEATHER_API_URL,
                params=params,
                timeout=(10, 45)
            )

            response.raise_for_status()
            break

        except requests.RequestException as error:
            print(f"Batch weather API failed: {error}")

            if attempt == 1:
                raise

            time.sleep(2)

    data = response.json()

    # Multiple locations return a list of weather responses.
    # A single location may return one dictionary.
    if isinstance(data, dict):
        data = [data]

    if len(data) != len(locations):
        raise ValueError(
            "Weather API returned an unexpected number of locations."
        )

    results = []

    for weather_data, (latitude, longitude) in zip(data, locations):
        results.append(
            format_weather_data(
                weather_data,
                latitude,
                longitude
            )
        )

    return results


def get_weather(latitude, longitude):
    """Fetch weather for one location."""

    results = get_weather_batch([
        (latitude, longitude)
    ])

    return results[0]
