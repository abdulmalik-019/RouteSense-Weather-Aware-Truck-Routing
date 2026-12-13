
def calculate_weather_risk(weather, load_weight_lb=0):
    """
    Calculate truck weather risk using wind, rain, snow and load weight.

    Wind input: km/h
    Rain and snow input: mm/hour
    Load input: pounds (lb)
    """

    # Convert weather values into required units
    wind_kmh = weather.get("wind_speed_kmh") or 0
    wind_mph = wind_kmh * 0.621371

    rain_mm = weather.get("rain_mm")
    if rain_mm is None:
        rain_mm = weather.get("precipitation_mm") or 0

    rain_in = rain_mm / 25.4

    snow_mm = weather.get("snowfall_mm") or 0
    snow_in = snow_mm / 25.4

    weather_code = weather.get("weather_code")

    risk_factors = []
    risk_levels = []
    no_travel = False

    # WIND RISK
    if wind_mph >= 55:
        risk_levels.append("No Travel")
        risk_factors.append("Dangerous wind speed")
        no_travel = True

    elif wind_mph >= 45:
        risk_levels.append("Severe")
        risk_factors.append("Severe wind")

        # No Travel only when load exceeds 30,000 lb
        if load_weight_lb > 30000:
            risk_levels.append("No Travel")
            risk_factors.append(
                "No travel: wind 45-54 mph with load above 30,000 lb"
            )
            no_travel = True

    elif wind_mph >= 35:
        risk_levels.append("High")
        risk_factors.append("High wind")

        # Heavy load increases risk to Severe
        if load_weight_lb > 40000:
            risk_levels.append("Severe")
            risk_factors.append(
                "Severe risk: wind 35-44 mph with load above 40,000 lb"
            )

    elif wind_mph >= 25:
        risk_levels.append("Moderate")
        risk_factors.append("Moderate wind")

    # RAIN RISK
    if rain_in > 1.00:
        risk_levels.append("No Travel")
        risk_factors.append("Extreme rainfall")
        no_travel = True

    elif rain_in >= 0.50:
        risk_levels.append("Severe")
        risk_factors.append("Severe rainfall")

    elif rain_in >= 0.25:
        risk_levels.append("High")
        risk_factors.append("Heavy rainfall")

    elif rain_in >= 0.10:
        risk_levels.append("Moderate")
        risk_factors.append("Moderate rainfall")

    # SNOW RISK
    if snow_in > 3.0:
        risk_levels.append("No Travel")
        risk_factors.append("Extreme snowfall")
        no_travel = True

    elif snow_in >= 2.0:
        risk_levels.append("Severe")
        risk_factors.append("Severe snowfall")

    elif snow_in >= 1.0:
        risk_levels.append("High")
        risk_factors.append("Heavy snowfall")

    elif snow_in >= 0.5:
        risk_levels.append("Moderate")
        risk_factors.append("Moderate snowfall")

    # THUNDERSTORM RISK
    if weather_code in [95, 96, 99]:
        risk_levels.append("High")
        risk_factors.append("Thunderstorm")

    # FINAL RISK LEVEL
    priority = {
        "Low": 0,
        "Moderate": 1,
        "High": 2,
        "Severe": 3,
        "No Travel": 4
    }

    risk_level = (
        max(risk_levels, key=lambda x: priority[x])
        if risk_levels else "Low"
    )

    score_mapping = {
        "Low": 0,
        "Moderate": 25,
        "High": 50,
        "Severe": 75,
        "No Travel": 100
    }

    risk_score = score_mapping[risk_level]

    return {
        "risk_score": risk_score,
        "risk_level": risk_level,
        "risk_factors": risk_factors,
        "no_travel": no_travel,
        "wind_speed_mph": round(wind_mph, 2),
        "rain_in_per_hour": round(rain_in, 3),
        "snow_in_per_hour": round(snow_in, 3)
    }
