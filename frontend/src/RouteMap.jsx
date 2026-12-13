
import { useEffect, useMemo, useState } from "react";

import {
    MapContainer,
    TileLayer,
    Polyline,
    CircleMarker,
    Popup,
    useMap,
} from "react-leaflet";


function FitMap({ routes }) {
    const map = useMap();

    useEffect(() => {
        const points = routes.flatMap((route) =>
            (route.geometry?.coordinates || []).map(
                ([longitude, latitude]) => [latitude, longitude]
            )
        );

        if (points.length > 0) {
            map.fitBounds(points, {
                padding: [35, 35],
                animate: false,
            });
        }
    }, [routes, map]);

    return null;
}


function getWeatherRisk(weather) {
    const windMph = (weather.wind_speed_kmh || 0) * 0.621371;
    const rainInches = (weather.rain_mm || 0) / 25.4;
    const snowInches = (weather.snowfall_mm || 0) / 25.4;

    const levels = [];

    if (windMph >= 55) {
        levels.push("No Travel");
    } else if (windMph >= 45) {
        levels.push("Severe");
    } else if (windMph >= 35) {
        levels.push("High");
    } else if (windMph >= 25) {
        levels.push("Moderate");
    }

    if (rainInches > 1) {
        levels.push("No Travel");
    } else if (rainInches >= 0.5) {
        levels.push("Severe");
    } else if (rainInches >= 0.25) {
        levels.push("High");
    } else if (rainInches >= 0.10) {
        levels.push("Moderate");
    }

    if (snowInches > 3) {
        levels.push("No Travel");
    } else if (snowInches >= 2) {
        levels.push("Severe");
    } else if (snowInches >= 1) {
        levels.push("High");
    } else if (snowInches >= 0.5) {
        levels.push("Moderate");
    }

    const priority = [
        "No Travel",
        "Severe",
        "High",
        "Moderate",
        "Low",
    ];

    return priority.find((level) => levels.includes(level)) || "Low";
}


function getRiskColor(level) {
    const colors = {
        Low: "#10b981",
        Moderate: "#f59e0b",
        High: "#f97316",
        Severe: "#e11d48",
        "No Travel": "#7f1d1d",
    };

    return colors[level] || "#10b981";
}


// Test conditions use wind speed to trigger each risk level.
function applyTestMode(forecast, testMode) {
    if (!forecast || testMode === "Actual Weather") {
        return forecast;
    }

    const testWindMph = {
        Moderate: 26,
        High: 36,
        Severe: 46,
        "No Travel": 56,
    };

    const windMph = testWindMph[testMode];

    if (!windMph) return forecast;

    return {
        ...forecast,
        wind_speed_kmh: windMph / 0.621371,
        rain_mm: 0,
        snowfall_mm: 0,
    };
}


function getForecastAtHour(point, selectedHour) {
    const hourly = point.weather?.hourly;

    if (!hourly?.time?.length) {
        return null;
    }

    const index = Math.min(
        selectedHour,
        hourly.time.length - 1
    );

    return {
        time: hourly.time[index],
        temperature_c: hourly.temperature_c?.[index] ?? null,
        humidity_percent: hourly.humidity_percent?.[index] ?? null,
        precipitation_mm: hourly.precipitation_mm?.[index] ?? 0,
        rain_mm: hourly.rain_mm?.[index] ?? 0,
        snowfall_mm: hourly.snowfall_mm?.[index] ?? 0,
        wind_speed_kmh: hourly.wind_speed_kmh?.[index] ?? 0,
        weather_code: hourly.weather_code?.[index] ?? null,
    };
}


function RouteMap({
    routes = [],
    selectedRoute = 0,
    selectedHour = 0,
    onSelectedHourChange = () => { },
}) {

    // Risk testing state
    const [testMode, setTestMode] = useState("Actual Weather");

    const activeRoute = routes[selectedRoute];

    const activeCoordinates = useMemo(() => {
        return (
            activeRoute?.geometry?.coordinates?.map(
                ([longitude, latitude]) => [latitude, longitude]
            ) || []
        );
    }, [activeRoute]);


    if (!activeRoute?.geometry?.coordinates?.length) {
        return (
            <div className="rounded-2xl bg-slate-100 p-8 text-center text-slate-500">
                Route map data is unavailable.
            </div>
        );
    }


    return (
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-lg">

            <MapContainer
                center={activeCoordinates[0]}
                zoom={7}
                scrollWheelZoom={false}
                dragging={false}
                doubleClickZoom={false}
                touchZoom={false}
                boxZoom={false}
                keyboard={false}
                zoomControl={false}
                className="h-[320px] w-full sm:h-[420px] lg:h-[480px]"
            >

                <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />

                <FitMap routes={[activeRoute]} />


                {/* Other route options */}
                {routes.map((route, index) => {

                    const coordinates = (
                        route.geometry?.coordinates || []
                    ).map(
                        ([longitude, latitude]) => [latitude, longitude]
                    );

                    if (!coordinates.length) return null;

                    return (
                        <Polyline
                            key={route.route_id ?? index}
                            positions={coordinates}
                            pathOptions={{
                                color:
                                    index === selectedRoute
                                        ? "#2563eb"
                                        : "#94a3b8",
                                weight:
                                    index === selectedRoute ? 6 : 3,
                                opacity:
                                    index === selectedRoute ? 0.95 : 0.5,
                            }}
                        />
                    );
                })}


                {/* Weather heatmap indicators */}
                {activeRoute.weather?.map((point, index) => {

                    const actualForecast = getForecastAtHour(
                        point,
                        selectedHour
                    );

                    const forecast = applyTestMode(
                        actualForecast,
                        testMode
                    );

                    if (!forecast) return null;

                    const level = getWeatherRisk(forecast);

                    return (
                        <CircleMarker
                            key={`heat-${index}`}
                            center={[
                                point.latitude,
                                point.longitude,
                            ]}
                            radius={19}
                            interactive={false}
                            pathOptions={{
                                color: getRiskColor(level),
                                weight: 1,
                                fillColor: getRiskColor(level),
                                fillOpacity: 0.35,
                                opacity: 0.5,
                            }}
                        />
                    );
                })}


                {/* Checkpoint markers */}
                {activeRoute.weather?.map((point, index) => {

                    const actualForecast = getForecastAtHour(
                        point,
                        selectedHour
                    );

                    const forecast = applyTestMode(
                        actualForecast,
                        testMode
                    );

                    const level = forecast
                        ? getWeatherRisk(forecast)
                        : point.risk?.risk_level || "Low";

                    const testScores = {
                        "Actual Weather": point.risk?.risk_score ?? 0,
                        Moderate: 25,
                        High: 50,
                        Severe: 75,
                        "No Travel": 100,
                    };

                    return (
                        <CircleMarker
                            key={`checkpoint-${index}`}
                            center={[
                                point.latitude,
                                point.longitude,
                            ]}
                            radius={8}
                            pathOptions={{
                                color: "#ffffff",
                                weight: 3,
                                fillColor: getRiskColor(level),
                                fillOpacity: 1,
                            }}
                        >

                            <Popup>
                                <strong>
                                    {point.checkpoint} checkpoint
                                </strong>

                                <br />

                                Forecast hour: {selectedHour}h

                                <br />

                                Forecast time: {forecast?.time || "N/A"}

                                <br />

                                Risk: {level}

                                <br />

                                Score: {testScores[testMode] ?? 0}/100

                                <br />

                                Temperature:{" "}
                                {forecast?.temperature_c ?? "N/A"}°C

                                <br />

                                Wind:{" "}
                                {forecast
                                    ? (forecast.wind_speed_kmh * 0.621371).toFixed(1)
                                    : "N/A"} mph

                                <br />

                                Rain:{" "}
                                {forecast
                                    ? (forecast.rain_mm / 25.4).toFixed(3)
                                    : "N/A"} in/hr

                                <br />

                                Snow:{" "}
                                {forecast
                                    ? (forecast.snowfall_mm / 25.4).toFixed(3)
                                    : "N/A"} in/hr

                                <br />

                                Risk Factors:{" "}
                                {testMode === "Actual Weather"
                                    ? point.risk?.risk_factors?.join(", ") || "None"
                                    : `Test condition: ${testMode}`}
                            </Popup>

                        </CircleMarker>
                    );
                })}

            </MapContainer>


            {/* Forecast controls */}
            <div className="space-y-4 border-t border-slate-100 bg-white p-4 sm:p-6">

                <div className="flex flex-wrap items-center justify-between gap-3">

                    <div>
                        <h3 className="text-sm font-extrabold text-slate-800">
                            Weather Forecast Timeline
                        </h3>

                        <p className="mt-1 text-xs text-slate-500">
                            Explore weather conditions across the next 48 hours.
                        </p>
                    </div>

                    <div className="rounded-xl bg-blue-50 px-4 py-2 text-sm font-bold text-blue-700">
                        +{selectedHour} Hours
                    </div>

                </div>


                <input
                    type="range"
                    min="0"
                    max="48"
                    step="1"
                    value={selectedHour}
                    onChange={(event) =>
                        onSelectedHourChange(Number(event.target.value))
                    }
                    className="h-2 w-full cursor-pointer accent-blue-600"
                    aria-label="Weather forecast hours"
                />


                <div className="flex justify-between text-xs font-semibold text-slate-400">
                    <span>Now</span>
                    <span>12 Hours</span>
                    <span>24 Hours</span>
                    <span>36 Hours</span>
                    <span>48 Hours</span>
                </div>


                {/* Risk Test Mode */}
                <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">

                    <label
                        htmlFor="risk-test-mode"
                        className="mb-2 block text-sm font-extrabold text-slate-800"
                    >
                        Risk Test Mode
                    </label>

                    <select
                        id="risk-test-mode"
                        value={testMode}
                        onChange={(event) =>
                            setTestMode(event.target.value)
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-blue-500"
                    >
                        <option value="Actual Weather">
                            Actual Weather
                        </option>
                        <option value="Moderate">
                            Test Moderate Risk
                        </option>
                        <option value="High">
                            Test High Risk
                        </option>
                        <option value="Severe">
                            Test Severe Risk
                        </option>
                        <option value="No Travel">
                            Test No Travel Risk
                        </option>
                    </select>

                    <p className="mt-2 text-xs text-slate-600">
                        Test mode changes only the map's displayed weather
                        risk. It does not change actual API data or backend results.
                    </p>

                </div>


                {/* Heatmap legend */}
                <div className="flex flex-wrap gap-x-4 gap-y-2 border-t border-slate-100 pt-4">

                    {[
                        ["Low", "#10b981"],
                        ["Moderate", "#f59e0b"],
                        ["High", "#f97316"],
                        ["Severe", "#e11d48"],
                        ["No Travel", "#7f1d1d"],
                    ].map(([label, color]) => (

                        <div
                            key={label}
                            className="flex items-center gap-2"
                        >
                            <span
                                className="h-3 w-3 rounded-full"
                                style={{ backgroundColor: color }}
                            />

                            <span className="text-xs font-semibold text-slate-600">
                                {label}
                            </span>
                        </div>

                    ))}

                </div>

            </div>

        </div>
    );
}

export default RouteMap;
