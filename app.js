/**
 * SkyFlow Weather Dashboard - Core Javascript Controller
 * Uses Open-Meteo API for Weather and Geocoding.
 */

// ==========================================================================
// Application State Management
// ==========================================================================
const state = {
    // Current temperature/wind units: 'c' (Celsius/kmh) or 'f' (Fahrenheit/mph)
    units: localStorage.getItem('skyflow_units') || 'c',



    // Active displayed location details
    currentLocation: JSON.parse(localStorage.getItem('skyflow_current_loc')) || {
        name: "New York",
        region: "New York",
        country: "United States",
        lat: 40.7128,
        lon: -74.0060
    },

    // Holds full weather API JSON response
    weatherData: null,

    // Holds air quality API JSON response
    aqiData: null,

    // Leaflet map instance and marker
    map: null,
    mapMarker: null,

    // Debounce timer for Geocoding input
    searchDebounceTimer: null
};

// Default coordinates to fall back to if geolocation fails and storage is empty
const DEFAULT_COORDS = { lat: 40.7128, lon: -74.0060, name: "New York", country: "United States", region: "New York" };

// ==========================================================================
// DOM Element Selectors
// ==========================================================================
const DOM = {
    body: document.body,
    searchInput: document.getElementById('search-input'),
    clearSearchBtn: document.getElementById('clear-search-btn'),
    searchSuggestions: document.getElementById('search-suggestions'),
    geoBtn: document.getElementById('geo-btn'),
    unitToggleBtn: document.getElementById('unit-toggle-btn'),
    unitC: document.getElementById('unit-c'),
    unitF: document.getElementById('unit-f'),

    // Main Display Card
    currentCityName: document.getElementById('current-city-name'),
    currentDateTime: document.getElementById('current-date-time'),
    currentTemp: document.getElementById('current-temp-value'),
    currentTempUnit: document.getElementById('current-temp-unit'),
    weatherPrimaryIcon: document.getElementById('weather-primary-icon-element'),
    weatherBadgeDesc: document.getElementById('weather-badge-desc'),
    feelsLike: document.getElementById('current-feels-like'),
    tempMax: document.getElementById('current-temp-max'),
    tempMin: document.getElementById('current-temp-min'),

    // Highlights Grid Elements
    valHumidity: document.getElementById('val-humidity'),
    fillHumidity: document.getElementById('fill-humidity'),
    descHumidity: document.getElementById('desc-humidity'),

    valWind: document.getElementById('val-wind'),
    unitWind: document.getElementById('unit-wind'),
    descWindDir: document.getElementById('desc-wind-dir'),
    compassNeedle: document.getElementById('compass-needle-dir'),

    valUV: document.getElementById('val-uv'),
    fillUV: document.getElementById('fill-uv'),
    descUV: document.getElementById('desc-uv'),

    valPressure: document.getElementById('val-pressure'),
    descPressure: document.getElementById('desc-pressure'),

    valSunrise: document.getElementById('val-sunrise'),
    valSunset: document.getElementById('val-sunset'),

    valRain: document.getElementById('val-rain'),
    descRain: document.getElementById('desc-rain'),

    // Forecast Layout Containers
    hourlyContainer: document.getElementById('hourly-forecast-container'),
    dailyContainer: document.getElementById('daily-forecast-container'),

    // Skeleton Screens & Content Wrappers
    currentWeatherSkeleton: document.getElementById('current-weather-skeleton'),
    currentWeatherContent: document.getElementById('current-weather-content'),

    // Background Particles Effect Container
    weatherEffects: document.getElementById('weather-effects'),

    // Offline Banner
    offlineBanner: document.getElementById('offline-banner'),

    // Toast Alert
    errorToast: document.getElementById('error-toast'),
    errorToastMessage: document.getElementById('error-toast-message'),
    closeToastBtn: document.getElementById('close-toast-btn'),

    // Severe Warning Alert Banner
    alertsBanner: document.getElementById('alerts-banner'),
    alertBannerTitle: document.getElementById('alert-banner-title'),
    alertBannerDesc: document.getElementById('alert-banner-desc'),
    closeAlertBtn: document.getElementById('close-alert-btn'),

    // SVG Trends Chart
    trendsSvg: document.getElementById('trends-svg'),
    trendsChartLabels: document.getElementById('trends-chart-labels'),

    // AQI Gauge & pollutant readings
    aqiVal: document.getElementById('aqi-val'),
    aqiDesc: document.getElementById('aqi-desc'),
    aqiGaugeCircle: document.getElementById('aqi-gauge-circle'),
    aqiPm25: document.getElementById('aqi-pm25'),
    aqiPm10: document.getElementById('aqi-pm10'),
    aqiOzone: document.getElementById('aqi-ozone'),
    aqiNo2: document.getElementById('aqi-no2'),

    // Attire & activities recommendations
    recClothing: document.getElementById('rec-clothing'),
    recActivity: document.getElementById('rec-activity')
};

// ==========================================================================
// Weather Code Mappings & Themes
// ==========================================================================
/**
 * Maps Open-Meteo weather codes to descriptive text, theme classes, and icons.
 * @param {number} code - Weather status code.
 * @param {number} isDay - 1 for day, 0 for night.
 * @returns {object} {description, icon, theme}
 */
function getWeatherConfig(code, isDay = 1) {
    const config = {
        0: { desc: "Clear Sky", icon: isDay ? "sun" : "moon", theme: isDay ? "theme-sunny" : "theme-night" },
        1: { desc: "Mainly Clear", icon: isDay ? "cloud-sun" : "cloud-moon", theme: isDay ? "theme-sunny" : "theme-night" },
        2: { desc: "Partly Cloudy", icon: isDay ? "cloud-sun" : "cloud-moon", theme: isDay ? "theme-cloudy" : "theme-night" },
        3: { desc: "Overcast", icon: "cloud", theme: "theme-cloudy" },
        45: { desc: "Fog", icon: "cloud-fog", theme: "theme-cloudy" },
        48: { desc: "Foggy Rime", icon: "cloud-fog", theme: "theme-cloudy" },
        51: { desc: "Light Drizzle", icon: "cloud-drizzle", theme: "theme-rainy" },
        53: { desc: "Moderate Drizzle", icon: "cloud-drizzle", theme: "theme-rainy" },
        55: { desc: "Dense Drizzle", icon: "cloud-drizzle", theme: "theme-rainy" },
        56: { desc: "Light Freezing Drizzle", icon: "cloud-drizzle", theme: "theme-rainy" },
        57: { desc: "Dense Freezing Drizzle", icon: "cloud-drizzle", theme: "theme-rainy" },
        61: { desc: "Slight Rain", icon: "cloud-rain", theme: "theme-rainy" },
        63: { desc: "Moderate Rain", icon: "cloud-rain", theme: "theme-rainy" },
        65: { desc: "Heavy Rain", icon: "cloud-rain", theme: "theme-rainy" },
        66: { desc: "Light Freezing Rain", icon: "cloud-rain", theme: "theme-rainy" },
        67: { desc: "Heavy Freezing Rain", icon: "cloud-rain", theme: "theme-rainy" },
        71: { desc: "Slight Snow Fall", icon: "snowflake", theme: "theme-snowy" },
        73: { desc: "Moderate Snow Fall", icon: "snowflake", theme: "theme-snowy" },
        75: { desc: "Heavy Snow Fall", icon: "snowflake", theme: "theme-snowy" },
        77: { desc: "Snow Grains", icon: "snowflake", theme: "theme-snowy" },
        80: { desc: "Slight Rain Showers", icon: "cloud-rain", theme: "theme-rainy" },
        81: { desc: "Moderate Rain Showers", icon: "cloud-rain", theme: "theme-rainy" },
        82: { desc: "Violent Rain Showers", icon: "cloud-rain", theme: "theme-rainy" },
        85: { desc: "Slight Snow Showers", icon: "snowflake", theme: "theme-snowy" },
        86: { desc: "Heavy Snow Showers", icon: "snowflake", theme: "theme-snowy" },
        95: { desc: "Thunderstorm", icon: "cloud-lightning", theme: "theme-thunderstorm" },
        96: { desc: "Thunderstorm Hail", icon: "cloud-lightning", theme: "theme-thunderstorm" },
        99: { desc: "Heavy Thunderstorm", icon: "cloud-lightning", theme: "theme-thunderstorm" }
    };

    return config[code] || { desc: "Unknown Weather", icon: "help-circle", theme: "theme-default" };
}

// ==========================================================================
// Initialization & Event Listeners
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
    initApp();
    setupEventListeners();
});

function initApp() {
    // 1. Set unit toggle indicator styling on load
    updateUnitToggleIndicator();

    // 2. Initial load of current location weather
    loadLocationWeather(state.currentLocation);



    // 4. Online/offline check
    updateOfflineStatus();
}

function setupEventListeners() {
    // Geolocation button
    DOM.geoBtn.addEventListener('click', handleGeolocationRequest);

    // Unit conversion toggle
    DOM.unitToggleBtn.addEventListener('click', toggleTemperatureUnits);

    // Search input suggestions triggers
    DOM.searchInput.addEventListener('input', (e) => {
        const query = e.target.value.trim();

        if (query.length > 0) {
            DOM.clearSearchBtn.classList.remove('hidden');
        } else {
            DOM.clearSearchBtn.classList.add('hidden');
        }

        // Debounce API calls for geocoding autocomplete
        clearTimeout(state.searchDebounceTimer);
        state.searchDebounceTimer = setTimeout(() => {
            handleSearchInput(query);
        }, 300);
    });

    DOM.clearSearchBtn.addEventListener('click', () => {
        DOM.searchInput.value = '';
        DOM.clearSearchBtn.classList.add('hidden');
        DOM.searchSuggestions.classList.add('hidden');
        DOM.searchInput.focus();
    });

    // Close suggestions dropdown on outside click
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.search-bar-wrapper')) {
            DOM.searchSuggestions.classList.add('hidden');
        }
    });

    // Handle keypresses on search input (ArrowUp, ArrowDown, Enter, Escape)
    DOM.searchInput.addEventListener('keydown', (e) => {
        const items = DOM.searchSuggestions.querySelectorAll('.suggestion-item');
        if (items.length === 0) {
            if (e.key === 'Enter') {
                const query = DOM.searchInput.value.trim();
                if (query.length >= 2) {
                    triggerSearchDirectly(query);
                }
            }
            return;
        }

        let activeIndex = -1;
        items.forEach((item, idx) => {
            if (item.classList.contains('active')) {
                activeIndex = idx;
            }
        });

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            const nextIndex = (activeIndex + 1) % items.length;
            if (activeIndex !== -1) items[activeIndex].classList.remove('active');
            items[nextIndex].classList.add('active');
            items[nextIndex].scrollIntoView({ block: 'nearest' });
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            const prevIndex = (activeIndex - 1 + items.length) % items.length;
            if (activeIndex !== -1) items[activeIndex].classList.remove('active');
            items[prevIndex].classList.add('active');
            items[prevIndex].scrollIntoView({ block: 'nearest' });
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (activeIndex !== -1) {
                items[activeIndex].click();
            } else {
                const query = DOM.searchInput.value.trim();
                if (query.length >= 2) {
                    triggerSearchDirectly(query);
                }
            }
        } else if (e.key === 'Escape') {
            DOM.searchSuggestions.classList.add('hidden');
        }
    });



    // Toast error dismiss button
    DOM.closeToastBtn.addEventListener('click', () => {
        DOM.errorToast.classList.add('hidden');
    });

    // Severe alert banner dismiss button
    DOM.closeAlertBtn.addEventListener('click', () => {
        DOM.alertsBanner.classList.add('hidden');
    });

    // Window online/offline alerts
    window.addEventListener('online', updateOfflineStatus);
    window.addEventListener('offline', updateOfflineStatus);
}

// ==========================================================================
// Core Data Loading Flows (Async/Await & Error Boundaries)
// ==========================================================================

/**
 * Loads geocoding coordinates and runs weather fetches for a specific location.
 * @param {object} loc - Location object {name, country, region, lat, lon}
 */
async function loadLocationWeather(loc) {
    toggleSkeletonState(true);
    state.currentLocation = loc;
    localStorage.setItem('skyflow_current_loc', JSON.stringify(loc));



    try {
        const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${loc.lat}&longitude=${loc.lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,showers,snowfall,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m&hourly=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,precipitation_probability&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max&timezone=auto`;
        const aqiUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${loc.lat}&longitude=${loc.lon}&current=european_aqi,us_aqi,pm2_5,pm10,ozone,nitrogen_dioxide&timezone=auto`;

        const [weatherRes, aqiRes] = await Promise.all([
            fetch(forecastUrl),
            fetch(aqiUrl).catch(err => {
                console.error("AQI fetch failed", err);
                return null;
            })
        ]);

        if (!weatherRes.ok) throw new Error("Weather service returned an error status.");

        const data = await weatherRes.json();
        state.weatherData = data;

        if (aqiRes && aqiRes.ok) {
            state.aqiData = await aqiRes.json();
        } else {
            state.aqiData = null;
        }

        // Cache weather data in localStorage for offline fallback
        localStorage.setItem(`skyflow_cache_${loc.lat}_${loc.lon}`, JSON.stringify({
            timestamp: Date.now(),
            weatherData: data,
            aqiData: state.aqiData
        }));

        renderDashboard();
    } catch (err) {
        console.error("Weather Fetch Error:", err);

        // Attempt to load from offline cache
        const cached = localStorage.getItem(`skyflow_cache_${loc.lat}_${loc.lon}`);
        if (cached) {
            const parsed = JSON.parse(cached);
            state.weatherData = parsed.weatherData || parsed.data;
            state.aqiData = parsed.aqiData || null;
            renderDashboard();
            showToastMessage("Viewing offline cached weather data.");
        } else {
            showToastMessage("Failed to fetch real-time weather. Check your network connection.");
        }
    } finally {
        toggleSkeletonState(false);
    }
}

/**
 * Handles browser location services to set target coordinates.
 */
function handleGeolocationRequest() {
    if (!navigator.geolocation) {
        showToastMessage("Geolocation is not supported by your browser.");
        return;
    }

    DOM.geoBtn.classList.add('loading');

    navigator.geolocation.getCurrentPosition(
        async (position) => {
            const lat = position.coords.latitude;
            const lon = position.coords.longitude;

            try {
                // Reverse geocoding using open-meteo geocoding or fallback title
                const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=Current%20Position&count=1&language=en&format=json`);
                let name = "Current Position";
                let region = "Local";
                let country = "";

                // If geocoding worked, fetch real address name
                const geoResp = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`);
                if (geoResp.ok) {
                    const geoData = await geoResp.json();
                    name = geoData.address.city || geoData.address.town || geoData.address.suburb || "Current Position";
                    region = geoData.address.state || "Local";
                    country = geoData.address.country || "";
                }

                loadLocationWeather({ name, region, country, lat, lon });
            } catch (err) {
                // Fall back with generic label if reverse lookup fails
                loadLocationWeather({ name: "My Coordinates", region: `${lat.toFixed(2)}, ${lon.toFixed(2)}`, country: "GPS", lat, lon });
            } finally {
                DOM.geoBtn.classList.remove('loading');
            }
        },
        (error) => {
            console.error("GPS Error:", error);
            showToastMessage("Unable to access location. Using default city.");
            DOM.geoBtn.classList.remove('loading');
            loadLocationWeather(DEFAULT_COORDS);
        },
        { enableHighAccuracy: true, timeout: 5000 }
    );
}

/**
 * Handles typing events in search input to fetch autocompleted list from geocoding endpoint.
 * @param {string} query - Entered city name.
 */
async function handleSearchInput(query) {
    if (query.length < 2) {
        DOM.searchSuggestions.classList.add('hidden');
        return;
    }

    try {
        const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=5&language=en&format=json`;
        const res = await fetch(url);
        if (!res.ok) throw new Error("Search geocoding error");

        const data = await res.json();
        renderSuggestionsDropdown(data.results || []);
    } catch (err) {
        console.error("Search input query failed", err);
    }
}

/**
 * Direct search trigger when user presses Enter without explicitly selecting a dropdown option.
 * Fetches coordinates for the typed text and loads weather for the top match.
 * @param {string} query - The search query
 */
async function triggerSearchDirectly(query) {
    try {
        const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1&language=en&format=json`;
        const res = await fetch(url);
        if (!res.ok) throw new Error("Search geocoding error");
        
        const data = await res.json();
        if (data.results && data.results.length > 0) {
            const item = data.results[0];
            DOM.searchSuggestions.classList.add('hidden');
            DOM.searchInput.value = '';
            DOM.clearSearchBtn.classList.add('hidden');
            
            loadLocationWeather({
                name: item.name,
                region: item.admin1 || '',
                country: item.country || '',
                lat: item.latitude,
                lon: item.longitude
            });
        } else {
            showToastMessage(`No cities found matching "${query}". Please check spelling.`);
        }
    } catch (err) {
        console.error("Direct search failed", err);
        showToastMessage("Search failed. Please check connection.");
    }
}

// ==========================================================================
// Rendering Engine (Dashboard components population)
// ==========================================================================

/**
 * Core trigger to update all dashboard elements when data state loads.
 */
function renderDashboard() {
    if (!state.weatherData) return;

    renderCurrentWeatherCard();
    renderHighlightsGrid();
    renderHourlyOutlook();
    renderDailyOutlook();
    
    renderAirQuality();
    renderTrendsChart();
    renderSmartRecommendations();
    renderSevereAlerts();

    // Initialize/refresh map centered at current coordinates
    initMap(state.currentLocation.lat, state.currentLocation.lon);

    // Initialize/refresh Lucide icons on newly generated DOM elements
    lucide.createIcons();
}

/**
 * Renders the primary large card showing temperatures, weather conditions, isDay/isNight themes.
 */
function renderCurrentWeatherCard() {
    const cur = state.weatherData.current;
    const loc = state.currentLocation;

    // Update City Title & Date
    DOM.currentCityName.textContent = loc.name;
    DOM.currentDateTime.textContent = formatLocalTimeHeader(cur.time);

    // Temperature Unit Values
    DOM.currentTemp.textContent = formatTemp(cur.temperature_2m);
    DOM.currentTempUnit.textContent = state.units === 'c' ? '°C' : '°F';

    // Feels Like, Min, Max values
    DOM.feelsLike.textContent = `${formatTemp(cur.apparent_temperature)}°`;
    DOM.tempMax.textContent = `${formatTemp(state.weatherData.daily.temperature_2m_max[0])}°`;
    DOM.tempMin.textContent = `${formatTemp(state.weatherData.daily.temperature_2m_min[0])}°`;

    // Map weather configurations (Icon, descriptions, gradients)
    const conf = getWeatherConfig(cur.weather_code, cur.is_day);
    DOM.weatherBadgeDesc.querySelector('span').textContent = conf.desc;

    // Inject Weather Icon
    DOM.weatherPrimaryIcon.innerHTML = `<i data-lucide="${conf.icon}" class="weather-large-icon"></i>`;

    // Trigger dynamic particles backdrop
    animateBackdrop(conf.theme);
}

/**
 * Population of detailed grid analytics: Wind direction compass, UV index levels, Precipitation gauges, pressure.
 */
function renderHighlightsGrid() {
    const cur = state.weatherData.current;
    const daily = state.weatherData.daily;

    // 1. Humidity Card
    DOM.valHumidity.textContent = cur.relative_humidity_2m;
    DOM.fillHumidity.style.width = `${cur.relative_humidity_2m}%`;
    DOM.descHumidity.textContent = getHumidityConditionDescriptor(cur.relative_humidity_2m);

    // 2. Wind Card
    DOM.valWind.textContent = state.units === 'c' ? Math.round(cur.wind_speed_10m) : Math.round(cur.wind_speed_10m * 0.621371);
    DOM.unitWind.textContent = state.units === 'c' ? 'km/h' : 'mph';
    DOM.descWindDir.textContent = getWindDirectionText(cur.wind_direction_10m);
    DOM.compassNeedle.style.transform = `rotate(${cur.wind_direction_10m}deg)`;

    // 3. UV Index
    const uvVal = daily.uv_index_max[0];
    DOM.valUV.textContent = uvVal.toFixed(1);

    // Progress fill mapping (max uv represented as 12)
    const uvPercentage = Math.min((uvVal / 12) * 100, 100);
    DOM.fillUV.style.width = `${uvPercentage}%`;
    DOM.descUV.textContent = getUVLevelDescriptor(uvVal);

    // 4. Pressure
    const pressVal = Math.round(cur.pressure_msl);
    DOM.valPressure.textContent = pressVal;
    DOM.descPressure.textContent = getPressureDescriptor(pressVal);

    // 5. Sun schedule
    DOM.valSunrise.textContent = formatLocalTimeString(daily.sunrise[0]);
    DOM.valSunset.textContent = formatLocalTimeString(daily.sunset[0]);

    // 6. Precipitation
    const rainVal = cur.precipitation || 0;
    DOM.valRain.textContent = rainVal.toFixed(1);
    DOM.descRain.textContent = getCloudCoverDescriptor(cur.cloud_cover);
}

/**
 * Renders next 24 hours horizontal scrolling cards.
 */
function renderHourlyOutlook() {
    DOM.hourlyContainer.innerHTML = '';
    const hourly = state.weatherData.hourly;
    const curTime = state.weatherData.current.time;

    // Find closest starting index in hourly timestamps for current time
    let startIndex = hourly.time.findIndex(timeStr => timeStr >= curTime);
    if (startIndex === -1) startIndex = 0;

    // Fetch next 24 indices
    for (let i = startIndex; i < startIndex + 24 && i < hourly.time.length; i++) {
        const timeStr = hourly.time[i];
        const tempVal = hourly.temperature_2m[i];
        const code = hourly.weather_code[i];
        const rainProb = hourly.precipitation_probability[i];

        // Check if day or night index (uses sunrise/sunset thresholds or static 6-18)
        const hour = parseInt(timeStr.split('T')[1].split(':')[0]);
        const isDay = hour > 6 && hour < 18 ? 1 : 0;
        const config = getWeatherConfig(code, isDay);

        const card = document.createElement('div');
        card.className = `hourly-item ${timeStr === curTime ? 'is-active' : ''}`;

        card.innerHTML = `
            <span class="hourly-time">${formatHourlyTimeLabel(timeStr)}</span>
            <i data-lucide="${config.icon}" class="hourly-icon" title="${config.desc}"></i>
            <span class="hourly-temp">${formatTemp(tempVal)}°</span>
            ${rainProb > 10 ? `<span class="hourly-pop" title="Precipitation Probability"><i data-lucide="droplet" style="width:10px; height:10px;"></i>${rainProb}%</span>` : ''}
        `;
        DOM.hourlyContainer.appendChild(card);
    }
}

/**
 * Renders daily 7-day outlook layout including relative high/low bar ranges.
 */
function renderDailyOutlook() {
    DOM.dailyContainer.innerHTML = '';
    const daily = state.weatherData.daily;

    // Determine overall high/low limits across 7 days to scale progress bars relatively
    const absoluteMax = Math.max(...daily.temperature_2m_max);
    const absoluteMin = Math.min(...daily.temperature_2m_min);
    const absoluteSpan = absoluteMax - absoluteMin || 1;

    for (let i = 0; i < daily.time.length; i++) {
        const dateStr = daily.time[i];
        const maxVal = daily.temperature_2m_max[i];
        const minVal = daily.temperature_2m_min[i];
        const code = daily.weather_code[i];

        const config = getWeatherConfig(code, 1); // default daily previews to day config

        // Calculate dynamic slider spacing boundaries
        const leftPercent = ((minVal - absoluteMin) / absoluteSpan) * 100;
        const widthPercent = ((maxVal - minVal) / absoluteSpan) * 100;

        const row = document.createElement('div');
        row.className = 'daily-item';

        const isToday = i === 0;
        const dayLabel = isToday ? 'Today' : getDayNameLabel(dateStr);

        row.innerHTML = `
            <span class="daily-day ${isToday ? 'today' : ''}">${dayLabel}</span>
            <div class="daily-icon-box" title="${config.desc}">
                <i data-lucide="${config.icon}" class="daily-icon"></i>
            </div>
            <div class="daily-temp-bar-wrapper" title="Temp Range: ${formatTemp(minVal)}° to ${formatTemp(maxVal)}°">
                <div class="daily-temp-bar-fill" style="left: ${leftPercent}%; width: ${widthPercent}%;"></div>
            </div>
            <div class="daily-temp-range">
                <span class="temp-min-val">${formatTemp(minVal)}°</span>
                <span class="temp-max-val">${formatTemp(maxVal)}°</span>
            </div>
        `;
        DOM.dailyContainer.appendChild(row);
    }
}

/**
 * Creates suggestion elements in search results overlay dropdown.
 * @param {Array} list - Array of coordinate search objects from geocoding lookup.
 */
function renderSuggestionsDropdown(list) {
    DOM.searchSuggestions.innerHTML = '';

    if (list.length === 0) {
        DOM.searchSuggestions.innerHTML = `
            <div class="suggestion-no-results">
                No matching cities found. Check spelling or try a different term.
            </div>
        `;
        DOM.searchSuggestions.classList.remove('hidden');
        return;
    }

    list.forEach((item) => {
        const div = document.createElement('div');
        div.className = 'suggestion-item';

        // Safe string concatenations for regions/states
        const regionStr = [item.admin1, item.country].filter(Boolean).join(', ');

        div.innerHTML = `
            <i data-lucide="map-pin" class="suggestion-icon"></i>
            <div class="suggestion-text">
                <span class="suggestion-name">${item.name}</span>
                <span class="suggestion-region">${regionStr}</span>
            </div>
        `;

        div.addEventListener('click', () => {
            DOM.searchSuggestions.classList.add('hidden');
            DOM.searchInput.value = '';
            DOM.clearSearchBtn.classList.add('hidden');

            loadLocationWeather({
                name: item.name,
                region: item.admin1 || '',
                country: item.country || '',
                lat: item.latitude,
                lon: item.longitude
            });
        });

        DOM.searchSuggestions.appendChild(div);
    });

    // Initialize icons in the dropdown
    lucide.createIcons();
    DOM.searchSuggestions.classList.remove('hidden');
}



// ==========================================================================
// Theme backdrops & Particle animations generator
// ==========================================================================
/**
 * Triggers particle setups dynamically depending on theme.
 * @param {string} themeName - Theme class (e.g. theme-sunny, theme-rainy, etc)
 */
function animateBackdrop(themeName) {
    if (!DOM.weatherEffects) return;

    // Clear any previous loops or elements
    DOM.weatherEffects.innerHTML = '';
    DOM.body.className = themeName;

    // 1. Rain and Storms
    if (themeName === 'theme-rainy' || themeName === 'theme-thunderstorm') {
        const count = themeName === 'theme-thunderstorm' ? 30 : 50;
        for (let i = 0; i < count; i++) {
            const drop = document.createElement('div');
            drop.className = 'rain-drop';
            drop.style.left = `${Math.random() * 100}vw`;
            drop.style.animationDuration = `${0.4 + Math.random() * 0.5}s`;
            drop.style.animationDelay = `${Math.random() * 2}s`;
            DOM.weatherEffects.appendChild(drop);
        }

        if (themeName === 'theme-thunderstorm') {
            const flash = document.createElement('div');
            flash.className = 'lightning-flash';
            DOM.weatherEffects.appendChild(flash);

            // Lightning loops
            const triggerLightningFlash = () => {
                if (DOM.body.className !== 'theme-thunderstorm') return;
                flash.classList.add('flash-anim');
                setTimeout(() => flash.classList.remove('flash-anim'), 1000);
                setTimeout(triggerLightningFlash, 5000 + Math.random() * 7000);
            };
            setTimeout(triggerLightningFlash, 2500);
        }
    }

    // 2. Snow particles
    else if (themeName === 'theme-snowy') {
        const count = 35;
        for (let i = 0; i < count; i++) {
            const flake = document.createElement('div');
            flake.className = 'snow-flake';
            flake.style.left = `${Math.random() * 100}vw`;
            const size = 2 + Math.random() * 4;
            flake.style.width = `${size}px`;
            flake.style.height = `${size}px`;
            flake.style.animationDuration = `${4 + Math.random() * 5}s`;
            flake.style.animationDelay = `${Math.random() * 5}s`;
            DOM.weatherEffects.appendChild(flake);
        }
    }
}



// ==========================================================================
// Unit Conversions & Skeletons Helper Toggles
// ==========================================================================
function toggleTemperatureUnits() {
    state.units = state.units === 'c' ? 'f' : 'c';
    localStorage.setItem('skyflow_units', state.units);
    
    updateUnitToggleIndicator();
    renderDashboard();
}


function updateUnitToggleIndicator() {
    if (state.units === 'c') {
        DOM.unitC.classList.add('active');
        DOM.unitF.classList.remove('active');
    } else {
        DOM.unitC.classList.remove('active');
        DOM.unitF.classList.add('active');
    }
}

function toggleSkeletonState(show) {
    if (show) {
        DOM.currentWeatherSkeleton.classList.remove('hidden');
        DOM.currentWeatherContent.classList.add('hidden');
    } else {
        DOM.currentWeatherSkeleton.classList.add('hidden');
        DOM.currentWeatherContent.classList.remove('hidden');
    }
}

function updateOfflineStatus() {
    if (navigator.onLine) {
        DOM.offlineBanner.classList.add('hidden');
    } else {
        DOM.offlineBanner.classList.remove('hidden');
    }
}

// ==========================================================================
// Statistical Formatting Utilities
// ==========================================================================
function formatTemp(celsiusVal) {
    if (state.units === 'f') {
        return Math.round((celsiusVal * 9 / 5) + 32);
    }
    return Math.round(celsiusVal);
}

function formatLocalTimeHeader(isoString) {
    if (!isoString) return '--';
    const parts = isoString.split('T');
    const [year, month, day] = parts[0].split('-').map(Number);
    const [hour, min] = parts[1].split(':').map(Number);

    const date = new Date(year, month - 1, day, hour, min);

    const dateOpt = { weekday: 'long', month: 'short', day: 'numeric' };
    const timeOpt = { hour: 'numeric', minute: '2-digit', hour12: true };

    return `${date.toLocaleDateString('en-US', dateOpt)} // ${date.toLocaleTimeString('en-US', timeOpt)}`;
}

function formatHourlyTimeLabel(isoString) {
    if (!isoString) return '--';
    const hour = parseInt(isoString.split('T')[1].split(':')[0]);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const dispHour = hour % 12 || 12;
    return `${dispHour} ${ampm}`;
}

function formatLocalTimeString(isoLocalString) {
    if (!isoLocalString) return '--:--';
    const parts = isoLocalString.split('T');
    if (parts.length < 2) return '--:--';
    const [hoursStr, minutesStr] = parts[1].split(':');
    let hours = parseInt(hoursStr, 10);
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12 || 12;
    return `${hours}:${minutesStr} ${ampm}`;
}

function getDayNameLabel(dateString) {
    const [year, month, day] = dateString.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    return date.toLocaleDateString('en-US', { weekday: 'short' });
}

// ==========================================================================
// Meteorological Quality Descriptors
// ==========================================================================
function getHumidityConditionDescriptor(humidity) {
    if (humidity < 30) return "Dry & Crisp air condition.";
    if (humidity <= 60) return "Optimal humidity balance.";
    if (humidity <= 80) return "Moderate sticky/humid conditions.";
    return "Extremely damp/humid environment.";
}

function getWindDirectionText(deg) {
    const compassDirs = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
    const index = Math.round(deg / 22.5) % 16;
    return `${compassDirs[index]} (${deg}°)`;
}

function getUVLevelDescriptor(uv) {
    if (uv <= 2) return "Low risk. Safe.";
    if (uv <= 5) return "Moderate risk. Wear shade.";
    if (uv <= 7) return "High risk. Protection needed.";
    if (uv <= 10) return "Very High risk. Limit sun.";
    return "Extreme hazard! Avoid sun.";
}

function getPressureDescriptor(hpa) {
    if (hpa < 1009) return "Low (Storm systems likely)";
    if (hpa <= 1020) return "Normal Barometric balance";
    return "High (Clear, calm anticyclonic air)";
}

function getCloudCoverDescriptor(percent) {
    if (percent < 15) return "Completely clear skies.";
    if (percent <= 50) return "Scattered partial clouds.";
    if (percent <= 80) return "Dense cloud covers.";
    return "Full overcast overcast conditions.";
}

// ==========================================================================
// Toast Messaging Alert System
// ==========================================================================
function showToastMessage(msg) {
    DOM.errorToastMessage.textContent = msg;
    DOM.errorToast.classList.remove('hidden');

    // Automatically close toast after 5 seconds
    setTimeout(() => {
        DOM.errorToast.classList.add('hidden');
    }, 5000);
}

// ==========================================================================
// Bottom Interactive Map, AQI Gauge, SVG Charting & Recommendations Engine
// ==========================================================================

/**
 * Initialises Leaflet Map on `#map-container`.
 * Handles clicks on the map to update the dashboard's active location.
 */
function initMap(lat, lon) {
    if (!state.map) {
        state.map = L.map('map-container', {
            zoomControl: true,
            scrollWheelZoom: false
        }).setView([lat, lon], 10);

        L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
            maxZoom: 19,
            attribution: '&copy; <a href="https://carto.com/">CARTO</a>'
        }).addTo(state.map);

        state.map.on('click', async (e) => {
            const { lat: clickLat, lng: clickLon } = e.latlng;
            try {
                const cityName = await reverseGeocode(clickLat, clickLon);
                loadLocationWeather({
                    name: cityName || `Coordinates: ${clickLat.toFixed(2)}, ${clickLon.toFixed(2)}`,
                    region: '',
                    country: '',
                    lat: clickLat,
                    lon: clickLon
                });
            } catch (err) {
                console.error("Map click fetch failed", err);
            }
        });
    } else {
        state.map.setView([lat, lon], 10);
    }

    if (state.mapMarker) {
        state.mapMarker.setLatLng([lat, lon]);
    } else {
        state.mapMarker = L.marker([lat, lon]).addTo(state.map);
    }
}

/**
 * Queries OSM Nominatim to fetch local town/city name from coords.
 */
async function reverseGeocode(lat, lon) {
    try {
        const res = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&accept-language=en`, {
            headers: {
                'User-Agent': 'SkyFlowWeatherDashboard/1.0'
            }
        });
        if (!res.ok) return null;
        const data = await res.json();
        if (data.address) {
            return data.address.city || data.address.town || data.address.village || data.address.suburb || data.address.county || data.address.state || data.name;
        }
        return null;
    } catch (err) {
        console.error("Reverse geocoding failed", err);
        return null;
    }
}

/**
 * Renders the circular Air Quality Index gauge and detail tables.
 */
function renderAirQuality() {
    if (!state.aqiData || !state.aqiData.current) {
        DOM.aqiVal.textContent = '--';
        DOM.aqiDesc.textContent = 'No Data';
        DOM.aqiPm25.textContent = '-- µg/m³';
        DOM.aqiPm10.textContent = '-- µg/m³';
        DOM.aqiOzone.textContent = '-- µg/m³';
        DOM.aqiNo2.textContent = '-- µg/m³';
        DOM.aqiGaugeCircle.style.borderColor = 'var(--card-border)';
        DOM.aqiGaugeCircle.style.boxShadow = 'none';
        return;
    }

    const cur = state.aqiData.current;
    const usAqi = Math.round(cur.us_aqi || 0);
    
    DOM.aqiVal.textContent = usAqi;
    DOM.aqiPm25.textContent = `${cur.pm2_5.toFixed(1)} µg/m³`;
    DOM.aqiPm10.textContent = `${cur.pm10.toFixed(1)} µg/m³`;
    DOM.aqiOzone.textContent = `${cur.ozone.toFixed(1)} µg/m³`;
    DOM.aqiNo2.textContent = `${cur.nitrogen_dioxide.toFixed(1)} µg/m³`;

    let color = '#10b981'; // Green
    let desc = 'Good';

    if (usAqi > 50 && usAqi <= 100) {
        color = '#eab308'; // Yellow
        desc = 'Moderate';
    } else if (usAqi > 100 && usAqi <= 150) {
        color = '#f97316'; // Orange
        desc = 'Sensitive';
    } else if (usAqi > 150 && usAqi <= 200) {
        color = '#ef4444'; // Red
        desc = 'Unhealthy';
    } else if (usAqi > 200) {
        color = '#a855f7'; // Purple
        desc = 'Hazardous';
    }

    DOM.aqiDesc.textContent = desc;
    DOM.aqiGaugeCircle.style.borderColor = color;
    DOM.aqiGaugeCircle.style.boxShadow = `0 0 20px ${color}40`;
}

/**
 * Renders the 7-day temperature curves and precipitation probability curves.
 */
function renderTrendsChart() {
    if (!state.weatherData || !state.weatherData.daily) return;
    const daily = state.weatherData.daily;
    const maxTemps = daily.temperature_2m_max;
    const minTemps = daily.temperature_2m_min;
    const timeLabels = daily.time;
    
    const allTemps = [...maxTemps, ...minTemps];
    const minBound = Math.floor(Math.min(...allTemps) - 2);
    const maxBound = Math.ceil(Math.max(...allTemps) + 2);
    const range = maxBound - minBound || 1;

    const width = 600;
    const height = 220;
    const paddingLeft = 40;
    const paddingRight = 30;
    const paddingTop = 25;
    const paddingBottom = 30;

    const plotWidth = width - paddingLeft - paddingRight;
    const plotHeight = height - paddingTop - paddingBottom;

    // Clear previous elements
    DOM.trendsSvg.innerHTML = '';
    DOM.trendsChartLabels.innerHTML = '';

    // Create horizontal grid lines
    const gridLineCount = 4;
    for (let i = 0; i <= gridLineCount; i++) {
        const yVal = paddingTop + (plotHeight / gridLineCount) * i;
        const tempVal = Math.round(maxBound - (range / gridLineCount) * i);
        
        // Grid Line
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line.setAttribute('x1', paddingLeft);
        line.setAttribute('y1', yVal);
        line.setAttribute('x2', width - paddingRight);
        line.setAttribute('y2', yVal);
        line.setAttribute('stroke', 'rgba(255, 255, 255, 0.06)');
        line.setAttribute('stroke-dasharray', '4, 4');
        DOM.trendsSvg.appendChild(line);

        // Y-Axis label
        const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        text.setAttribute('x', paddingLeft - 8);
        text.setAttribute('y', yVal + 4);
        text.setAttribute('fill', 'var(--text-muted)');
        text.setAttribute('font-size', '10px');
        text.setAttribute('text-anchor', 'end');
        text.textContent = `${tempVal}°`;
        DOM.trendsSvg.appendChild(text);
    }

    const pointsMax = [];
    const pointsMin = [];
    const stepX = plotWidth / (maxTemps.length - 1);

    maxTemps.forEach((val, idx) => {
        const x = paddingLeft + idx * stepX;
        const yMax = paddingTop + plotHeight - ((val - minBound) / range) * plotHeight;
        const yMin = paddingTop + plotHeight - ((minTemps[idx] - minBound) / range) * plotHeight;
        
        pointsMax.push({ x, y: yMax, val });
        pointsMin.push({ x, y: yMin, val: minTemps[idx] });

        // Add labels below the chart
        const dayLabel = getDayNameLabel(timeLabels[idx]);
        const lblDiv = document.createElement('div');
        lblDiv.style.width = `${stepX}px`;
        lblDiv.style.textAlign = 'center';
        lblDiv.textContent = dayLabel;
        DOM.trendsChartLabels.appendChild(lblDiv);
    });

    const createSmoothPath = (points) => {
        let d = `M ${points[0].x} ${points[0].y}`;
        for (let i = 0; i < points.length - 1; i++) {
            const cpX1 = points[i].x + stepX / 3;
            const cpY1 = points[i].y;
            const cpX2 = points[i + 1].x - stepX / 3;
            const cpY2 = points[i + 1].y;
            d += ` C ${cpX1} ${cpY1}, ${cpX2} ${cpY2}, ${points[i+1].x} ${points[i+1].y}`;
        }
        return d;
    };

    const maxPathD = createSmoothPath(pointsMax);
    const minPathD = createSmoothPath(pointsMin);

    // Definitions for gradients
    const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    
    const maxGrad = document.createElementNS('http://www.w3.org/2000/svg', 'linearGradient');
    maxGrad.setAttribute('id', 'maxGrad');
    maxGrad.setAttribute('x1', '0');
    maxGrad.setAttribute('y1', '0');
    maxGrad.setAttribute('x2', '0');
    maxGrad.setAttribute('y2', '1');
    maxGrad.innerHTML = `
        <stop offset="0%" stop-color="rgba(249, 115, 22, 0.25)" />
        <stop offset="100%" stop-color="rgba(249, 115, 22, 0)" />
    `;
    defs.appendChild(maxGrad);

    const minGrad = document.createElementNS('http://www.w3.org/2000/svg', 'linearGradient');
    minGrad.setAttribute('id', 'minGrad');
    minGrad.setAttribute('x1', '0');
    minGrad.setAttribute('y1', '0');
    minGrad.setAttribute('x2', '0');
    minGrad.setAttribute('y2', '1');
    minGrad.innerHTML = `
        <stop offset="0%" stop-color="rgba(56, 189, 248, 0.15)" />
        <stop offset="100%" stop-color="rgba(56, 189, 248, 0)" />
    `;
    defs.appendChild(minGrad);
    DOM.trendsSvg.appendChild(defs);

    // Max fill
    const maxArea = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    maxArea.setAttribute('d', `${maxPathD} L ${pointsMax[pointsMax.length-1].x} ${paddingTop + plotHeight} L ${paddingLeft} ${paddingTop + plotHeight} Z`);
    maxArea.setAttribute('fill', 'url(#maxGrad)');
    DOM.trendsSvg.appendChild(maxArea);

    // Min fill
    const minArea = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    minArea.setAttribute('d', `${minPathD} L ${pointsMin[pointsMin.length-1].x} ${paddingTop + plotHeight} L ${paddingLeft} ${paddingTop + plotHeight} Z`);
    minArea.setAttribute('fill', 'url(#minGrad)');
    DOM.trendsSvg.appendChild(minArea);

    // Max Line
    const maxLine = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    maxLine.setAttribute('d', maxPathD);
    maxLine.setAttribute('fill', 'none');
    maxLine.setAttribute('stroke', '#f97316');
    maxLine.setAttribute('stroke-width', '3');
    maxLine.setAttribute('filter', 'drop-shadow(0 4px 6px rgba(249, 115, 22, 0.4))');
    DOM.trendsSvg.appendChild(maxLine);

    // Min Line
    const minLine = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    minLine.setAttribute('d', minPathD);
    minLine.setAttribute('fill', 'none');
    minLine.setAttribute('stroke', '#38bdf8');
    minLine.setAttribute('stroke-width', '3');
    minLine.setAttribute('filter', 'drop-shadow(0 4px 6px rgba(56, 189, 248, 0.4))');
    DOM.trendsSvg.appendChild(minLine);

    // Add nodes
    pointsMax.forEach((pt) => {
        const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        dot.setAttribute('cx', pt.x);
        dot.setAttribute('cy', pt.y);
        dot.setAttribute('r', '4');
        dot.setAttribute('fill', '#ffffff');
        dot.setAttribute('stroke', '#f97316');
        dot.setAttribute('stroke-width', '2');
        DOM.trendsSvg.appendChild(dot);

        const valText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        valText.setAttribute('x', pt.x);
        valText.setAttribute('y', pt.y - 8);
        valText.setAttribute('fill', 'var(--text-primary)');
        valText.setAttribute('font-size', '10px');
        valText.setAttribute('font-weight', 'bold');
        valText.setAttribute('text-anchor', 'middle');
        valText.textContent = `${Math.round(pt.val)}°`;
        DOM.trendsSvg.appendChild(valText);
    });

    pointsMin.forEach((pt) => {
        const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        dot.setAttribute('cx', pt.x);
        dot.setAttribute('cy', pt.y);
        dot.setAttribute('r', '4');
        dot.setAttribute('fill', '#ffffff');
        dot.setAttribute('stroke', '#38bdf8');
        dot.setAttribute('stroke-width', '2');
        DOM.trendsSvg.appendChild(dot);

        const valText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        valText.setAttribute('x', pt.x);
        valText.setAttribute('y', pt.y + 16);
        valText.setAttribute('fill', 'var(--text-primary)');
        valText.setAttribute('font-size', '10px');
        valText.setAttribute('font-weight', 'bold');
        valText.setAttribute('text-anchor', 'middle');
        valText.textContent = `${Math.round(pt.val)}°`;
        DOM.trendsSvg.appendChild(valText);
    });
}

/**
 * Renders clothing & attire recommendations based on the weather conditions.
 */
function renderSmartRecommendations() {
    if (!state.weatherData || !state.weatherData.current) return;
    const cur = state.weatherData.current;
    const temp = cur.temperature_2m;
    const rain = cur.precipitation || 0;
    const wind = cur.wind_speed_10m;
    const uv = state.weatherData.daily ? state.weatherData.daily.uv_index_max[0] : 0;

    let clothing = '';
    let activity = '';

    if (temp >= 28) {
        clothing = "Wear loose, light clothing (t-shirts, shorts, cotton). A cap and sunglasses are recommended to shield from glare.";
    } else if (temp >= 18 && temp < 28) {
        clothing = "Perfect weather for comfortable clothing. Short sleeves or a light shirt will be optimal for the day.";
    } else if (temp >= 8 && temp < 18) {
        clothing = "Cooler temperature. Wearing layers like a hoodie, sweater, or light windbreaker with long trousers is recommended.";
    } else {
        clothing = "Freezing conditions. Put on heavy layers: a thick thermal jacket, scarf, gloves, and insulated footwear.";
    }

    if (rain > 0) {
        clothing += " Don't forget to take a rain jacket or a reliable compact umbrella before heading out.";
    }

    if (rain > 5 || cur.weather_code === 95 || cur.weather_code === 96 || cur.weather_code === 99) {
        activity = "Heavy rain/thunderstorms active. Best to stay indoors, catch up on reading, watch a movie, or work on indoor hobbies.";
    } else if (wind > 45) {
        activity = "Strong, hazardous wind gusts. Limit outdoor walking, avoid cycling, and keep away from high structures or trees.";
    } else if (uv > 6) {
        activity = "High UV Index. Apply SPF 30+ sunscreen. Plan outdoor activities in the early morning or evening to avoid mid-day exposure.";
    } else if (temp >= 15 && temp <= 26 && rain === 0) {
        activity = "Superb outdoor climate! Great day for hiking, running, cycling, or visiting a local park.";
    } else {
        activity = "Calm weather. Good for general outdoor activities, but keep the temperature in mind and stay layered as needed.";
    }

    DOM.recClothing.textContent = clothing;
    DOM.recActivity.textContent = activity;
}

/**
 * Automatically parses local meteorological criteria and triggers warnings.
 */
function renderSevereAlerts() {
    if (!state.weatherData || !state.weatherData.current) {
        DOM.alertsBanner.classList.add('hidden');
        return;
    }

    const cur = state.weatherData.current;
    const temp = cur.temperature_2m;
    const wind = cur.wind_speed_10m;
    const rain = cur.rain || 0;
    const snowfall = cur.snowfall || 0;
    const code = cur.weather_code;

    let alertTitle = '';
    let alertDesc = '';

    if (temp >= 38) {
        alertTitle = 'Extreme Heat Warning';
        alertDesc = `Temperatures reaching ${temp}°C. Avoid direct sun exposure, stay hydrated, and limit strenuous outdoor work.`;
    } else if (temp <= -6) {
        alertTitle = 'Extreme Cold Warning';
        alertDesc = `Dangerous freeze levels at ${temp}°C. Avoid exposure to prevent frostbite; ensure pipes and heating systems are insulated.`;
    } else if (wind >= 50) {
        alertTitle = 'High Wind Warning';
        alertDesc = `Sustained winds of ${wind} km/h detected. Secure light outdoor objects and exercise extreme caution when traveling.`;
    } else if (rain >= 15) {
        alertTitle = 'Heavy Rain / Flash Flood Warning';
        alertDesc = `Intense precipitation rate of ${rain} mm/h. Avoid low-lying paths and streams; do not attempt to drive through water accumulation.`;
    } else if (snowfall >= 4) {
        alertTitle = 'Severe Blizzard Warning';
        alertDesc = `Heavy snowfall rate of ${snowfall} cm/h. Expect zero visibility and icy roads; delay travel until pathways are cleared.`;
    } else if (code === 95 || code === 96 || code === 99) {
        alertTitle = 'Severe Thunderstorm Warning';
        alertDesc = 'Active storm cells with high lightning and flash flood potential. Stay indoors away from electrical appliances.';
    }

    if (alertTitle) {
        DOM.alertBannerTitle.textContent = alertTitle;
        DOM.alertBannerDesc.textContent = alertDesc;
        DOM.alertsBanner.classList.remove('hidden');
    } else {
        DOM.alertsBanner.classList.add('hidden');
    }
}
