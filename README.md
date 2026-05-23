# SkyFlow - Real-time Weather Intelligence

SkyFlow is a premium, real-time weather intelligence dashboard built with vanilla JavaScript, HTML, and CSS. It offers predictive hourly charting, 7-day outlooks, and localized geotracking without the need for complex frameworks.

## Features
- **Real-time Weather Data**: Fetches current weather conditions, including temperature, humidity, wind velocity, and UV index.
- **7-Day Outlook & Hourly Forecasts**: Interactive trend charts and carousels for hourly and weekly forecasts.
- **Interactive Radar Map**: Integrates Leaflet map for clicking anywhere on the globe to query localized weather.
- **Air Quality Index (AQI)**: Monitors PM2.5, PM10, Ozone, and NO2.
- **Smart Recommendations**: Suggests attire and outdoor activities based on current conditions.
- **Offline Fallback**: Displays cached weather data when the user loses network connectivity.
- **Unit Conversion**: Easily toggle between Celsius/Kilometers and Fahrenheit/Miles.

## APIs Used
- [Open-Meteo API](https://open-meteo.com/) for weather, forecasting, and AQI data.
- [Nominatim (OpenStreetMap)](https://nominatim.openstreetmap.org/) for reverse geocoding.
- [Leaflet JS](https://leafletjs.com/) for interactive maps.
- [Lucide Icons](https://lucide.dev/) for crisp, scalable UI icons.

## Setup Instructions
Since this app is built with vanilla web technologies, there are no dependencies to install. 

1. Clone or download the repository.
2. Open `index.html` in your favorite modern browser.
3. Ensure you have an active internet connection on the first load so it can fetch the weather APIs.

## Hosting (Deploying)
You can host this application easily for free on platforms like **GitHub Pages**, **Vercel**, or **Netlify**:
1. **GitHub Pages**: Push this code to a GitHub repository, go to Settings > Pages, and select your main branch.
2. **Netlify / Vercel**: Drag and drop the project folder directly into their web dashboard to get an instant live link.
