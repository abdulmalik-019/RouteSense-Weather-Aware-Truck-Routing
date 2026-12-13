
import requests
import time
from django.core.cache import cache
WEATHER_API_URL = "https://api.open-meteo.com/v1/forecast"
WEATHER_CACHE_TIMEOUT = 1800  # 30 minutes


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
    Fetch weather for multiple locations.
    Uses cache to reduce repeated API requests.
    """
    try:
        cache.set("redis_connection_test", "connected", 60)
        print("REDIS CACHE TEST:", cache.get("redis_connection_test"))
    except Exception as error:
        print("REDIS CACHE ERROR:", repr(error))

    if not locations:
        return []

    results_by_location = {}
    missing_locations = []

    
        # Check fresh cache first, then backup cache
    for latitude, longitude in locations:
        cache_key = f"weather_{latitude}_{longitude}"
        backup_key = f"weather_backup_{latitude}_{longitude}"

        cached_weather = cache.get(cache_key)

        if cached_weather is not None:
            results_by_location[cache_key] = cached_weather
            continue

        backup_weather = cache.get(backup_key)

        if backup_weather is not None:
            results_by_location[cache_key] = backup_weather
        else:
            missing_locations.append((latitude, longitude))

    if not missing_locations:
        return [
            results_by_location[f"weather_{lat}_{lon}"]
            for lat, lon in locations
        ]

    latitudes = ",".join(
        str(latitude) for latitude, longitude in missing_locations
    )

    longitudes = ",".join(
        str(longitude) for latitude, longitude in missing_locations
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
                f"for {len(missing_locations)} locations"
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

            if response is not None and response.status_code == 429:
                print("Weather API rate limit reached. Using backup cache.")

                for latitude, longitude in missing_locations:
                    cache_key = f"weather_{latitude}_{longitude}"
                    backup_key = f"weather_backup_{latitude}_{longitude}"

                    backup_weather = cache.get(backup_key)

                    if backup_weather is None:
                        raise requests.HTTPError(
                            "Rate limit reached and backup weather data is unavailable."
                        )

                    results_by_location[cache_key] = backup_weather

                return [
                    results_by_location[f"weather_{lat}_{lon}"]
                    for lat, lon in locations
                ]

            if attempt == 1:
                raise

            time.sleep(5)

    data = response.json()

    if isinstance(data, dict):
        data = [data]

    if len(data) != len(missing_locations):
        raise ValueError(
            "Weather API returned an unexpected number of locations."
        )

    for weather_data, (latitude, longitude) in zip(
        data, missing_locations
    ):
        formatted_weather = format_weather_data(
            weather_data,
            latitude,
            longitude
        )

        cache_key = f"weather_{latitude}_{longitude}"
        backup_key = f"weather_backup_{latitude}_{longitude}"

        cache.set(
            cache_key,
            formatted_weather,
            WEATHER_CACHE_TIMEOUT
        )
        cache.set(
        backup_key,
        formatted_weather,
        86400  # 24 hours
)

        results_by_location[cache_key] = formatted_weather

    return [
        results_by_location[f"weather_{lat}_{lon}"]
        for lat, lon in locations
    ]



def get_weather(latitude, longitude):
    """Fetch weather for one location."""

    results = get_weather_batch([
        (latitude, longitude)
    ])

    return results[0]
