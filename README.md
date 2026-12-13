# RouteSense – Weather-Aware Truck Routing System

## Project Overview

RouteSense is a weather-aware truck routing application that helps drivers identify safer routes based on real-time and forecasted weather conditions.

The system evaluates weather conditions at different checkpoints along a route and calculates risk levels using wind speed, rainfall, snowfall, and truck load weight. It also compares alternative routes and recommends the safest available option.

## Key Features

- Multiple route generation and comparison.
- Weather data integration using Open-Meteo.
- Route mapping and navigation using OpenStreetMap and OSRM.
- Automatic weather checkpoints at configurable intervals (10, 25, and 50 miles).
- Arrival-time-based weather forecast analysis.
- Weather risk calculation based on wind, rain, snow, and load weight.
- Five risk levels: Low, Moderate, High, Severe, and No Travel.
- Color-coded checkpoint markers.
- Interactive weather forecast slider.
- Safest route recommendation.
- Route risk summary and comparison.
- Input validation and error handling.

## Technologies Used

### Frontend
- React.js
- Vite
- JavaScript
- Tailwind CSS
- Leaflet / React Leaflet

### Backend
- Python
- Django
- Django REST Framework
- REST APIs

### External APIs and Services
- Open-Meteo Weather API
- OpenStreetMap Nominatim API
- OSRM Routing API

## Project Structure

```text
weather-aware-truck-routing/
│
├── backend/
│   ├── routes/
│   ├── weather/
│   ├── risk_engine/
│   └── manage.py
│
├── frontend/
│   ├── src/
│   ├── public/
│   └── package.json
│
└── README.md
```

## Installation and Setup

### 1. Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd weather-aware-truck-routing
```

### 2. Backend Setup

```bash
cd backend
python -m venv .venv
```

Activate the virtual environment on Windows:

```bash
.venv\Scripts\activate
```

Install dependencies:

```bash
pip install django djangorestframework django-cors-headers requests
```

Start the backend server:

```bash
python manage.py runserver
```

Backend API:

```text
http://127.0.0.1:8000/
```

### 3. Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Frontend URL:

```text
http://localhost:5173/
```

## API Endpoint

### Generate Routes

**Method:** POST

**Endpoint:**

```text
/api/generate/
```

The API accepts route information such as:

- Origin
- Destination
- Load weight in pounds
- Checkpoint interval in miles
- Departure date and time

It returns route alternatives, weather information, checkpoint risk assessments, and route recommendations.

## Weather Risk Assessment

RouteSense evaluates weather conditions and assigns risk levels:

| Risk Level | Map Color |
|---|---|
| Low | Green |
| Moderate | Yellow |
| High | Orange |
| Severe | Red |
| No Travel | Brown |

Risk calculations consider weather conditions and truck load weight to help identify potentially unsafe driving conditions.

## Route Recommendation

Alternative routes are evaluated using the following priority:

1. Lowest No Travel distance.
2. Lowest Severe-risk distance.
3. Lowest High-risk distance.
4. Lowest average risk score.
5. Shortest travel duration.

The system recommends the route with the lowest overall safety risk according to these priorities.

## Future Improvements

- Live traffic integration.
- More advanced route optimization.
- Improved weather alert notifications.
- Cloud deployment and scalability improvements.

## Project Purpose

This project was developed as part of the Spotter AI assessment to demonstrate the integration of weather forecasting, route optimization, risk assessment, and interactive mapping in a practical truck-routing application.