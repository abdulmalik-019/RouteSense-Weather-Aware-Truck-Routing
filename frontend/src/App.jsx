import { useState } from "react";
import RouteMap from "./RouteMap";


function getForecastAtHour(point, selectedHour) {
  const hourly = point.weather?.hourly;

  if (!hourly?.time?.length) {
    return point.weather || {};
  }

  const index = Math.min(selectedHour, hourly.time.length - 1);

  return {
    time: hourly.time[index],
    temperature_c: hourly.temperature_c?.[index] ?? null,
    humidity_percent: hourly.humidity_percent?.[index] ?? null,
    rain_mm: hourly.rain_mm?.[index] ?? 0,
    snowfall_mm: hourly.snowfall_mm?.[index] ?? 0,
    wind_speed_kmh: hourly.wind_speed_kmh?.[index] ?? 0,
  };
}

function getForecastRisk(weather, loadWeight) {
  const windMph = (weather.wind_speed_kmh || 0) * 0.621371;
  const rain = (weather.rain_mm || 0) / 25.4;
  const snow = (weather.snowfall_mm || 0) / 25.4;

  const levels = [];

  if (windMph >= 55) {
    levels.push("No Travel");
  } else if (windMph >= 45) {
    levels.push(loadWeight > 30000 ? "No Travel" : "Severe");
  } else if (windMph >= 35) {
    levels.push(loadWeight > 40000 ? "Severe" : "High");
  } else if (windMph >= 25) {
    levels.push("Moderate");
  }

  if (rain > 1) levels.push("No Travel");
  else if (rain >= 0.5) levels.push("Severe");
  else if (rain >= 0.25) levels.push("High");
  else if (rain >= 0.10) levels.push("Moderate");

  if (snow > 3) levels.push("No Travel");
  else if (snow >= 2) levels.push("Severe");
  else if (snow >= 1) levels.push("High");
  else if (snow >= 0.5) levels.push("Moderate");

  const priority = [
    "No Travel",
    "Severe",
    "High",
    "Moderate",
    "Low",
  ];

  return priority.find(level => levels.includes(level)) || "Low";
}


function App() {
  const [origin, setOrigin] = useState("New Delhi, India");
  const [destination, setDestination] = useState("Jaipur, India");
  const [loadWeight, setLoadWeight] = useState("20000");
  const [selectedHour, setSelectedHour] = useState(0);

  // Baaki existing states yahan rahengi
  const [departureDate, setDepartureDate] = useState(() => {
    const now = new Date();
    const localDate = new Date(
      now.getTime() - now.getTimezoneOffset() * 60000
    );

    return localDate.toISOString().slice(0, 10);
  });

  const [departureTime, setDepartureTime] = useState(() => {
    const now = new Date();

    return `${String(now.getHours()).padStart(2, "0")}:${String(
      now.getMinutes()
    ).padStart(2, "0")}`;
  });
  const [checkpointInterval, setCheckpointInterval] = useState("25");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [selectedRoute, setSelectedRoute] = useState(0);
  const [riskFilter, setRiskFilter] = useState("All");

  const generateRoute = async (e) => {
    e.preventDefault();

    if (!origin.trim() || !destination.trim()) {
      setError("Please enter both origin and destination.");
      return;
    }

    if (
      !loadWeight ||
      Number(loadWeight) < 0 ||
      !Number.isFinite(Number(loadWeight))
    ) {
      setError("Please enter a valid truck load weight in pounds.");
      return;
    }

    setLoading(true);
    setError("");
    setResult(null);
    setSelectedRoute(0);
    setRiskFilter("All");

    try {
      const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
      const response = await fetch(
        `${API_BASE_URL}/api/generate/`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            origin,
            destination,
            load_weight_lb: Number(loadWeight),
            checkpoint_interval_miles: Number(checkpointInterval),
            departure_datetime: `${departureDate}T${departureTime}:00`,
          }),
        }
      );
      const responseText = await response.text();

      console.log("Response status:", response.status);
      console.log("Response body:", responseText);

      const data = JSON.parse(responseText);

      

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to generate route.");
      }

      console.log(
        "Full Route Data:",
        JSON.stringify(data.routes, null, 2)
      );

      setResult(data);
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  const activeRoute = result?.routes?.[selectedRoute];
  const weatherPoints = activeRoute?.weather || [];

  const forecastPoints = weatherPoints.map((point) => {
    const forecast = getForecastAtHour(point, selectedHour);

    return {
      ...point,
      forecastWeather: forecast,
      forecastRiskLevel: getForecastRisk(
        forecast,
        Number(loadWeight)
      ),
    };
  });

  const filteredWeather =
    riskFilter === "All"
      ? forecastPoints
      : forecastPoints.filter(
        (point) => point.forecastRiskLevel === riskFilter
      );

  // Risk badge colors
  const riskStyle = (level) => {
    const styles = {
      Low: "border-emerald-200 bg-emerald-50 text-emerald-700",
      Moderate: "border-amber-200 bg-amber-50 text-amber-700",
      High: "border-orange-200 bg-orange-50 text-orange-700",
      Severe: "border-rose-200 bg-rose-50 text-rose-700",
      "No Travel": "border-red-300 bg-red-100 text-red-800",
    };

    return styles[level] || styles.Low;
  };

  // Risk progress bar colors
  const riskBar = (level) => {
    const styles = {
      Low: "bg-emerald-500",
      Moderate: "bg-amber-400",
      High: "bg-orange-500",
      Severe: "bg-rose-600",
      "No Travel": "bg-red-800",
    };

    return styles[level] || styles.Low;
  };

  const features = [
    {
      icon: "⌁",
      number: "01",
      title: "Intelligent routing",
      description:
        "Compare route options and make every journey count.",
    },
    {
      icon: "☁",
      number: "02",
      title: "Weather intelligence",
      description:
        "Understand changing conditions along your journey.",
    },
    {
      icon: "⬡",
      number: "03",
      title: "Proactive risk alerts",
      description:
        "Spot potential weather hazards before they slow you down.",
    },
  ];

  const riskFilters = [
    "All",
    "Low",
    "Moderate",
    "High",
    "Severe",
    "No Travel",
  ];

  return (
    <div className="routesense min-h-screen overflow-x-hidden bg-[#f4f7fb] text-slate-900">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&family=Manrope:wght@400;500;600;700;800&display=swap');

        .routesense {
          font-family: 'DM Sans', sans-serif;
        }

        .routesense h1,
        .routesense h2,
        .routesense h3,
        .routesense h4 {
          font-family: 'Manrope', sans-serif;
        }

        .hero-grid {
          background-image:
            linear-gradient(rgba(255,255,255,.055) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,.055) 1px, transparent 1px);
          background-size: 42px 42px;
          mask-image: linear-gradient(to right, black, transparent 88%);
        }

        .hero-glow {
          background: radial-gradient(circle, rgba(40,190,255,.28), transparent 68%);
        }

        .soft-shadow {
          box-shadow: 0 18px 55px rgba(15, 35, 70, .08);
        }

        .card-shadow {
          box-shadow: 0 8px 28px rgba(15, 35, 70, .055);
        }

        .float-slow {
          animation: floatSlow 6s ease-in-out infinite;
        }

        @keyframes floatSlow {
          0%,100% { transform: translateY(0); }
          50% { transform: translateY(-9px); }
        }

        @media (prefers-reduced-motion: reduce) {
          .float-slow { animation: none; }
        }
      `}</style>

      {/* Navigation */}
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <a href="#" className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-700 text-2xl text-white shadow-lg shadow-blue-200">
              🚚
            </div>

            <div>
              <div className="text-xl font-extrabold tracking-tight text-slate-950">
                Route<span className="text-blue-600">Sense</span>
              </div>

              <div className="text-[11px] font-medium tracking-wide text-slate-500">
                WEATHER-AWARE LOGISTICS
              </div>
            </div>
          </a>

          <div className="hidden items-center gap-8 text-sm font-semibold text-slate-500 md:flex">
            <a href="#planner" className="transition hover:text-blue-600">
              Route planner
            </a>
            <a href="#intelligence" className="transition hover:text-blue-600">
              Platform
            </a>
            <a href="#results" className="transition hover:text-blue-600">
              Analysis
            </a>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-2">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-50" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
            </span>

            <span className="text-xs font-bold text-emerald-700">
              All systems online
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6 sm:py-9 lg:space-y-10 lg:px-8">

        {/* Hero */}
        <section className="relative isolate overflow-hidden rounded-[2rem] bg-[#071b3b] px-6 py-10 text-white shadow-2xl shadow-blue-950/15 sm:px-10 sm:py-14 lg:px-14 lg:py-16">
          <div className="hero-grid pointer-events-none absolute inset-0 opacity-70" />
          <div className="hero-glow pointer-events-none absolute -right-24 -top-32 h-[30rem] w-[30rem] rounded-full" />
          <div className="pointer-events-none absolute -right-20 bottom-[-13rem] h-[28rem] w-[28rem] rounded-full border border-cyan-200/15" />
          <div className="pointer-events-none absolute right-12 top-10 h-40 w-40 rounded-full border border-white/10 bg-cyan-300/5 blur-[1px]" />

          <div className="relative grid items-center gap-10 lg:grid-cols-[1.15fr_.85fr]">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-cyan-200/20 bg-cyan-200/10 px-3.5 py-2 text-[10px] font-extrabold tracking-[.2em] text-cyan-200 sm:text-xs">
                <span className="h-1.5 w-1.5 rounded-full bg-cyan-300" />
                SMART FLEET MANAGEMENT
              </div>

              <h1 className="mt-6 text-4xl font-extrabold leading-[1.12] tracking-tight sm:text-5xl lg:text-6xl">
                Every mile, <span className="text-cyan-300">smarter.</span>
                <br />
                Every delivery, safer.
              </h1>

              <p className="mt-5 max-w-xl text-sm leading-7 text-slate-300 sm:text-base">
                Plan better truck journeys with intelligent route options,
                weather insights and proactive risk analysis — all in one place.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <a
                  href="#planner"
                  className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-5 py-3.5 text-sm font-extrabold text-[#062044] shadow-lg shadow-cyan-950/20 transition hover:-translate-y-0.5 hover:bg-cyan-300"
                >
                  Plan a journey <span aria-hidden="true">↗</span>
                </a>

                <a
                  href="#intelligence"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-white/10"
                >
                  Explore platform <span aria-hidden="true">↓</span>
                </a>
              </div>

              <div className="mt-9 flex flex-wrap gap-x-6 gap-y-3 text-xs font-semibold text-slate-300">
                <span className="flex items-center gap-2">
                  <span className="text-cyan-300">✦</span>
                  Weather-aware planning
                </span>

                <span className="flex items-center gap-2">
                  <span className="text-cyan-300">✦</span>
                  Risk intelligence
                </span>

                <span className="flex items-center gap-2">
                  <span className="text-cyan-300">✦</span>
                  Route comparison
                </span>
              </div>
            </div>

            <div className="relative hidden min-h-[300px] lg:block">
              <div className="absolute right-2 top-4 h-64 w-64 rounded-full bg-blue-500/20 blur-3xl" />

              <div className="float-slow absolute right-8 top-2 w-[min(100%,390px)] rounded-3xl border border-white/15 bg-white/[0.08] p-5 shadow-2xl backdrop-blur-xl">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-300">
                      ROUTE OVERVIEW
                    </p>

                    <p className="mt-1 text-lg font-extrabold">
                      Delhi <span className="text-cyan-300">→</span> Jaipur
                    </p>
                  </div>

                  <span className="rounded-lg bg-emerald-400/15 px-2.5 py-1.5 text-[10px] font-bold text-emerald-300">
                    OPTIMIZED
                  </span>
                </div>

                <div className="relative my-6 flex items-center justify-between px-3">
                  <div className="absolute left-8 right-8 top-1/2 h-[2px] -translate-y-1/2 bg-gradient-to-r from-cyan-300 via-blue-400 to-cyan-300" />

                  <span className="relative z-10 flex h-9 w-9 items-center justify-center rounded-full border-4 border-[#17345a] bg-emerald-400 text-sm text-[#082044]">
                    ●
                  </span>

                  <span className="relative z-10 flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-200/30 bg-cyan-300/15 text-2xl">
                    🚚
                  </span>

                  <span className="relative z-10 flex h-9 w-9 items-center justify-center rounded-full border-4 border-[#17345a] bg-rose-400 text-sm text-white">
                    ●
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-white/[0.08] p-4">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Planning mode
                    </p>
                    <p className="mt-1 font-bold text-white">Smart routing</p>
                  </div>

                  <div className="rounded-2xl bg-white/[0.08] p-4">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Safety layer
                    </p>
                    <p className="mt-1 font-bold text-cyan-200">
                      Weather + risk
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-300/15 bg-emerald-300/10 px-3 py-2.5 text-xs font-semibold text-emerald-200">
                  <span>✓</span> Ready to analyze your next journey
                </div>
              </div>

              <div className="absolute bottom-0 left-0 rounded-2xl border border-white/15 bg-[#102b50]/90 px-4 py-3 shadow-xl backdrop-blur">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Built for the road ahead
                </p>
                <p className="mt-1 text-sm font-extrabold text-white">
                  Smarter logistics decisions
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Planner */}
        <section id="planner" className="scroll-mt-28">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[.2em] text-blue-600">
                Journey planner
              </p>

              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
                Where is your next delivery?
              </h2>

              <p className="mt-2 text-sm text-slate-500">
                Enter your locations to generate a weather-aware truck route.
              </p>
            </div>

            <div className="hidden items-center gap-2 rounded-full bg-white px-3.5 py-2 text-xs font-bold text-slate-500 shadow-sm sm:flex">
              <span className="text-blue-600">◎</span>
              Route planning workspace
            </div>
          </div>

          <div className="rounded-[1.75rem] border border-slate-200/80 bg-white p-5 card-shadow sm:p-7 lg:p-8">
            <form onSubmit={generateRoute}>
              <div className="grid gap-4 lg:grid-cols-[1fr_auto_1fr] lg:items-end">
                <div className="min-w-0">
                  <label
                    className="mb-2.5 block text-xs font-extrabold uppercase tracking-wider text-slate-500"
                    htmlFor="origin"
                  >
                    Starting point
                  </label>

                  <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 transition focus-within:border-blue-400 focus-within:bg-white focus-within:ring-4 focus-within:ring-blue-100">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-sm text-emerald-700">
                      ●
                    </span>

                    <input
                      id="origin"
                      value={origin}
                      onChange={(e) => setOrigin(e.target.value)}
                      placeholder="Enter starting location"
                      required
                      className="min-w-0 w-full bg-transparent py-4 text-sm font-semibold text-slate-800 outline-none placeholder:font-normal placeholder:text-slate-400"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setOrigin(destination);
                    setDestination(origin);
                  }}
                  title="Swap locations"
                  aria-label="Swap locations"
                  className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-100 bg-blue-50 text-xl font-bold text-blue-600 transition hover:rotate-180 hover:bg-blue-600 hover:text-white lg:mb-0.5"
                >
                  ⇄
                </button>

                <div className="min-w-0">
                  <label
                    className="mb-2.5 block text-xs font-extrabold uppercase tracking-wider text-slate-500"
                    htmlFor="destination"
                  >
                    Destination
                  </label>

                  <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 transition focus-within:border-blue-400 focus-within:bg-white focus-within:ring-4 focus-within:ring-blue-100">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-sm text-rose-600">
                      ●
                    </span>

                    <input
                      id="destination"
                      value={destination}
                      onChange={(e) => setDestination(e.target.value)}
                      placeholder="Enter destination"
                      required
                      className="min-w-0 w-full bg-transparent py-4 text-sm font-semibold text-slate-800 outline-none placeholder:font-normal placeholder:text-slate-400"
                    />
                  </div>
                </div>
              </div>

              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <div className="min-w-0">
                  <label
                    htmlFor="departureDate"
                    className="mb-2.5 block text-xs font-extrabold uppercase tracking-wider text-slate-500"
                  >
                    Departure date
                  </label>

                  <input
                    id="departureDate"
                    type="date"
                    value={departureDate}
                    onChange={(e) => setDepartureDate(e.target.value)}
                    required
                    className="w-full min-w-0 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm font-semibold text-slate-800 outline-none transition focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-100"
                  />
                </div>

                <div className="min-w-0">
                  <label
                    htmlFor="departureTime"
                    className="mb-2.5 block text-xs font-extrabold uppercase tracking-wider text-slate-500"
                  >
                    Departure time
                  </label>

                  <input
                    id="departureTime"
                    type="time"
                    value={departureTime}
                    onChange={(e) => setDepartureTime(e.target.value)}
                    required
                    className="w-full min-w-0 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm font-semibold text-slate-800 outline-none transition focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-100"
                  />
                </div>
              </div>

              <p className="mt-2 text-xs text-slate-400">
                Select the planned date and local departure time for your truck.
              </p>

              <div className="mt-6">
                <label
                  htmlFor="loadWeight"
                  className="mb-2.5 block text-xs font-extrabold uppercase tracking-wider text-slate-500"
                >
                  Truck load weight (lbs)
                </label>

                <div className="max-w-md rounded-2xl border border-slate-200 bg-slate-50 px-4 transition focus-within:border-blue-400 focus-within:bg-white focus-within:ring-4 focus-within:ring-blue-100">
                  <input
                    id="loadWeight"
                    type="number"
                    min="0"
                    step="1"
                    value={loadWeight}
                    onChange={(e) => setLoadWeight(e.target.value)}
                    placeholder="Enter load weight in pounds"
                    required
                    className="w-full bg-transparent py-4 text-sm font-semibold text-slate-800 outline-none placeholder:font-normal placeholder:text-slate-400"
                  />
                </div>

                <p className="mt-2 text-xs text-slate-400">
                  Enter the total cargo weight in pounds (lb).
                </p>
              </div>
              <div className="mt-6">
                <label
                  htmlFor="checkpointInterval"
                  className="mb-2.5 block text-xs font-extrabold uppercase tracking-wider text-slate-500"
                >
                  Weather checkpoint interval
                </label>

                <div className="max-w-md">
                  <select
                    id="checkpointInterval"
                    value={checkpointInterval}
                    onChange={(e) => setCheckpointInterval(e.target.value)}
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm font-semibold text-slate-800 outline-none transition focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-100"
                  >
                    <option value="10">Every 10 miles — Detailed</option>
                    <option value="25">Every 25 miles — Balanced</option>
                    <option value="50">Every 50 miles — Faster</option>
                  </select>
                </div>

                <p className="mt-2 text-xs text-slate-400">
                  Choose how frequently weather conditions are checked along the route.
                </p>
              </div>
              <div className="mt-6 flex flex-col gap-4 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-base">
                    🌦️
                  </span>
                  Weather-aware route generation
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-7 py-4 text-sm font-extrabold text-white shadow-lg shadow-blue-200 transition hover:-translate-y-0.5 hover:bg-blue-700 hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
                >
                  {loading ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                      Analyzing journey...
                    </>
                  ) : (
                    <>
                      ✦ Generate smart route <span>→</span>
                    </>
                  )}
                </button>
              </div>
            </form>

            {error && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
              >
                <span className="text-lg">⚠</span>
                <span>{error}</span>
              </div>
            )}
          </div>
        </section>

        {/* Loading */}
        {loading && (
          <section className="rounded-3xl border border-blue-100 bg-white p-10 text-center card-shadow">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50">
              <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-blue-100 border-t-blue-600" />
            </div>

            <h3 className="mt-5 text-lg font-extrabold text-slate-900">
              Mapping your journey
            </h3>

            <p className="mt-2 text-sm text-slate-500">
              Comparing routes and checking weather conditions along the way.
            </p>
          </section>
        )}

        {/* Platform features */}
        {!result && !loading && (
          <section id="intelligence" className="scroll-mt-28">
            <div className="mb-5">
              <p className="text-xs font-extrabold uppercase tracking-[.2em] text-blue-600">
                One platform. Better decisions.
              </p>

              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-950">
                Logistics intelligence, at a glance.
              </h2>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {features.map((item) => (
                <article
                  key={item.title}
                  className="group rounded-3xl border border-slate-200/80 bg-white p-6 card-shadow transition duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-xl"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-2xl font-bold text-blue-600 transition group-hover:bg-blue-600 group-hover:text-white">
                      {item.icon}
                    </div>

                    <span className="text-xs font-extrabold tracking-widest text-slate-300">
                      {item.number}
                    </span>
                  </div>

                  <h3 className="mt-5 text-lg font-extrabold text-slate-900">
                    {item.title}
                  </h3>

                  <p className="mt-2 text-sm leading-6 text-slate-500">
                    {item.description}
                  </p>

                  <div className="mt-5 h-1 w-10 rounded-full bg-cyan-400 transition-all group-hover:w-16" />
                </article>
              ))}
            </div>
          </section>
        )}

        {/* Results */}
        {result && (
          <div id="results" className="scroll-mt-28 space-y-8">

            {/* Journey overview */}
            <section>
              <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-[.2em] text-blue-600">
                    Your results
                  </p>

                  <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
                    Journey overview
                  </h2>
                </div>

                <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-700">
                  <span>✓</span> Analysis complete
                </span>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-3xl bg-[#0b2145] p-6 text-white soft-shadow">
                  <p className="text-xs font-semibold text-blue-200">
                    Available routes
                  </p>

                  <p className="mt-3 text-4xl font-extrabold">
                    {result.routes_count ?? result.routes?.length ?? 0}
                  </p>

                  <p className="mt-2 text-xs text-slate-300">
                    Weather checks every {result.checkpoint_interval_miles ?? checkpointInterval} miles
                  </p>
                </div>

                <div className="rounded-3xl border border-slate-200 bg-white p-6 card-shadow">
                  <p className="text-xs font-semibold text-slate-500">
                    Starting location
                  </p>

                  <p className="mt-3 truncate text-lg font-extrabold text-slate-900">
                    {result.origin?.name || origin}
                  </p>

                  <p className="mt-2 text-xs font-bold text-emerald-600">
                    ● Origin point
                  </p>
                </div>

                <div className="rounded-3xl border border-slate-200 bg-white p-6 card-shadow">
                  <p className="text-xs font-semibold text-slate-500">
                    Destination
                  </p>

                  <p className="mt-3 truncate text-lg font-extrabold text-slate-900">
                    {result.destination?.name || destination}
                  </p>

                  <p className="mt-2 text-xs font-bold text-rose-600">
                    ● Destination point
                  </p>
                </div>
              </div>
            </section>

            {/* Route comparison */}
            <section>
              <div className="mb-5">
                <p className="text-xs font-extrabold uppercase tracking-[.2em] text-blue-600">
                  Route comparison
                </p>

                <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-950">
                  Choose your route
                </h2>

                <p className="mt-2 text-sm text-slate-500">
                  Compare safety statistics and select a route to view its weather analysis.
                </p>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                {result.routes?.map((route, index) => (
                  <button
                    key={route.route_id ?? index}
                    type="button"
                    onClick={() => {
                      setSelectedRoute(index);
                      setRiskFilter("All");
                    }}
                    className={`min-w-0 rounded-3xl border p-5 text-left transition duration-200 hover:-translate-y-1 hover:shadow-xl sm:p-6 ${selectedRoute === index
                      ? "border-blue-400 bg-blue-50/70 shadow-lg shadow-blue-100"
                      : "border-slate-200 bg-white card-shadow hover:border-blue-200"
                      }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-blue-600">
                          Route option {index + 1}
                        </p>

                        <h3 className="mt-2 text-xl font-extrabold text-slate-950">
                          Route {route.route_id}
                        </h3>
                      </div>

                      {route.recommended ? (
                        <span className="shrink-0 rounded-full bg-emerald-100 px-3 py-2 text-[10px] font-extrabold text-emerald-700">
                          ✓ Recommended
                        </span>
                      ) : (
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-xl text-blue-600">
                          ⌁
                        </span>
                      )}
                    </div>

                    <div className="mt-5 grid grid-cols-2 gap-3">
                      <div className="rounded-2xl bg-white p-4">
                        <p className="text-xs font-semibold text-slate-500">
                          Distance
                        </p>

                        <p className="mt-2 text-2xl font-extrabold text-slate-950">
                          {route.distance_miles ?? "N/A"}
                        </p>

                        <p className="mt-1 text-[11px] text-slate-400">
                          Miles
                        </p>
                      </div>

                      <div className="rounded-2xl bg-white p-4">
                        <p className="text-xs font-semibold text-slate-500">
                          Duration
                        </p>

                        <p className="mt-2 text-2xl font-extrabold text-slate-950">
                          {route.duration_minutes ?? "N/A"}
                        </p>

                        <p className="mt-1 text-[11px] text-slate-400">
                          Minutes
                        </p>
                      </div>
                    </div>

                    {/* Route risk statistics */}
                    <div className="mt-5 grid grid-cols-2 gap-3">
                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-xs text-slate-500">
                          No Travel miles
                        </p>

                        <p className="mt-1 font-extrabold text-red-800">
                          {route.no_travel_miles ?? 0} mi
                        </p>
                      </div>

                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-xs text-slate-500">
                          Severe miles
                        </p>

                        <p className="mt-1 font-extrabold text-rose-600">
                          {route.severe_miles ?? 0} mi
                        </p>
                      </div>

                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-xs text-slate-500">
                          High risk miles
                        </p>

                        <p className="mt-1 font-extrabold text-orange-600">
                          {route.high_miles ?? 0} mi
                        </p>
                      </div>

                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-xs text-slate-500">
                          Average risk score
                        </p>

                        <p className="mt-1 font-extrabold text-slate-900">
                          {route.average_risk_score ?? 0} / 100
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-500">
                        🌦 {route.weather?.length || 0} weather checkpoints
                      </span>

                      <span className="text-xs font-extrabold text-blue-600">
                        {selectedRoute === index
                          ? "✓ Currently selected"
                          : "View route details →"}
                      </span>
                    </div>

                    {route.recommendation_reason && (
                      <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50 p-3">
                        <p className="text-xs font-extrabold text-blue-800">
                          Recommendation analysis
                        </p>

                        <p className="mt-1 text-xs leading-5 text-slate-600">
                          {route.recommendation_reason}
                        </p>
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </section>

            {/* Interactive Map */}
            <section className="rounded-[1.75rem] border border-slate-200 bg-white p-5 card-shadow sm:p-7">
              <div className="mb-5">
                <p className="text-xs font-extrabold uppercase tracking-[.2em] text-blue-600">
                  Live route visualization
                </p>

                <h2 className="mt-2 text-2xl font-extrabold text-slate-950">
                  Interactive route map
                </h2>

                <p className="mt-2 text-sm text-slate-500">
                  Explore your selected truck route and weather checkpoints.
                </p>
              </div>

              <RouteMap
                routes={result.routes || []}
                selectedRoute={selectedRoute}
                selectedHour={selectedHour}
                onSelectedHourChange={setSelectedHour}
              />

              <div className="mt-4 flex flex-wrap gap-4 text-xs font-bold text-slate-600">
                <span className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full bg-emerald-500" />
                  Low risk
                </span>

                <span className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full bg-amber-400" />
                  Moderate risk
                </span>

                <span className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full bg-orange-500" />
                  High risk
                </span>

                <span className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full bg-rose-600" />
                  Severe risk
                </span>

                <span className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full bg-red-800" />
                  No Travel
                </span>
              </div>
            </section>

            {/* Weather checkpoint analysis */}
            {activeRoute && (
              <section className="rounded-[1.75rem] border border-slate-200 bg-white p-5 card-shadow sm:p-7">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-[.2em] text-blue-600">
                      Weather intelligence
                    </p>

                    <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-950">
                      Checkpoint analysis
                    </h2>

                    <p className="mt-2 text-sm text-slate-500">
                      Weather conditions and risk indicators for Route{" "}
                      {activeRoute.route_id}.
                    </p>
                  </div>

                  <div className="rounded-2xl bg-blue-50 px-5 py-3">
                    <p className="text-xs font-bold text-blue-600">
                      Checkpoints
                    </p>

                    <p className="mt-1 text-2xl font-extrabold text-blue-950">
                      {weatherPoints.length}
                    </p>
                  </div>
                </div>

                {/* Risk filters */}
                <div className="mt-6 flex flex-wrap gap-2">
                  {riskFilters.map((filter) => (
                    <button
                      key={filter}
                      type="button"
                      onClick={() => setRiskFilter(filter)}
                      className={`rounded-xl px-4 py-2.5 text-xs font-extrabold transition ${riskFilter === filter
                        ? "bg-[#0b2145] text-white shadow-md"
                        : "border border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:bg-blue-50"
                        }`}
                    >
                      {filter === "All" ? "All risks" : filter}
                    </button>
                  ))}
                </div>

                {/* Checkpoint cards */}
                <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {filteredWeather.map((point, index) => {
                    const level = point.forecastRiskLevel;
                    const forecast = point.forecastWeather;

                    const scoreMap = {
                      Low: 0,
                      Moderate: 25,
                      High: 50,
                      Severe: 75,
                      "No Travel": 100,
                    };

                    const score = scoreMap[level];

                    return (
                      <article
                        key={`${point.checkpoint}-${index}`}
                        className="min-w-0 rounded-3xl border border-slate-200 bg-slate-50/70 p-5 transition hover:border-blue-200 hover:bg-white hover:shadow-lg"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-slate-400">
                              Checkpoint {index + 1}
                            </p>

                            <h3 className="mt-2 break-words text-base font-extrabold capitalize text-slate-900">
                              {point.checkpoint}
                            </h3>
                          </div>

                          <span
                            className={`shrink-0 rounded-full border px-3 py-1.5 text-[10px] font-extrabold ${riskStyle(
                              level
                            )}`}
                          >
                            {level}
                          </span>
                        </div>

                        <div className="mt-5 grid grid-cols-2 gap-x-3 gap-y-4">
                          <div>
                            <p className="text-xs text-slate-500">
                              🌡 Temperature
                            </p>

                            <p className="mt-1 font-extrabold text-slate-900">
                              {forecast.temperature_c ?? "N/A"}°C
                            </p>
                          </div>

                          <div>
                            <p className="text-xs text-slate-500">
                              💧 Humidity
                            </p>

                            <p className="mt-1 font-extrabold text-slate-900">
                              {forecast.humidity_percent ?? "N/A"}%
                            </p>
                          </div>

                          <div>
                            <p className="text-xs text-slate-500">
                              🌧 Rainfall
                            </p>

                            <p className="mt-1 font-extrabold text-slate-900">
                              {forecast.rain_mm ?? "N/A"} mm
                            </p>
                          </div>

                          <div>
                            <p className="text-xs text-slate-500">
                              💨 Wind speed
                            </p>

                            <p className="mt-1 font-extrabold text-slate-900">
                              {forecast.wind_speed_kmh ?? "N/A"} km/h
                            </p>
                          </div>
                        </div>

                        <div className="mt-5 border-t border-slate-200 pt-4">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-bold text-slate-600">
                              Weather risk score
                            </p>

                            <p className="text-sm font-extrabold text-slate-900">
                              {score}
                              <span className="text-xs font-semibold text-slate-400">
                                {" "}/ 100
                              </span>
                            </p>
                          </div>

                          <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200">
                            <div
                              className={`h-full rounded-full transition-all duration-700 ${riskBar(
                                level
                              )}`}
                              style={{ width: `${score}%` }}
                            />
                          </div>

                          {level !== "Low" ? (
                            <p className="mt-4 text-xs leading-5 text-rose-700">
                              ⚠ Forecast indicates {level} weather conditions.
                            </p>
                          ) : (
                            <p className="mt-4 flex items-center gap-2 text-xs font-bold text-emerald-700">
                              <span>✓</span>
                              No major weather risk detected
                            </p>
                          )}
                        </div>
                      </article>
                    );
                  })}

                  {filteredWeather.length === 0 && (
                    <div className="col-span-full rounded-3xl bg-slate-50 px-5 py-12 text-center">
                      <div className="text-3xl">⌕</div>

                      <p className="mt-3 text-sm font-bold text-slate-700">
                        No {riskFilter.toLowerCase()} risk checkpoints found.
                      </p>

                      <button
                        type="button"
                        onClick={() => setRiskFilter("All")}
                        className="mt-3 text-xs font-extrabold text-blue-600 hover:underline"
                      >
                        Show all checkpoints
                      </button>
                    </div>
                  )}
                </div>
              </section>
            )}
          </div>
        )}

        {/* Footer */}
        <footer className="border-t border-slate-200 py-7">
          <div className="flex flex-col items-center justify-between gap-3 text-center sm:flex-row sm:text-left">
            <div>
              <p className="text-lg font-extrabold tracking-tight text-slate-900">
                Route<span className="text-blue-600">Sense</span>
              </p>

              <p className="mt-1 text-xs text-slate-500">
                Weather-aware truck routing system
              </p>
            </div>

            <p className="text-xs font-medium text-slate-400">
              Plan smarter. Drive safer. Deliver better.
            </p>
          </div>
        </footer>
      </main>
    </div>
  );
}

export default App;
