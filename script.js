const API_KEY = 'da4e65cbe4d17b9edfb4083af5a1c482';
const WEATHER_URL = 'https://api.openweathermap.org/data/2.5/weather';
const FORECAST_URL = 'https://api.openweathermap.org/data/2.5/forecast';


// Forms & controls
const searchForm = document.getElementById('search-form');
const cityInput = document.getElementById('city-input');
const useLocationBtn = document.getElementById('use-location-btn');
const darkToggleBtn = document.getElementById('dark-toggle');
const unitToggleCheckbox = document.getElementById('unit-toggle');
const unitLabel = document.getElementById('unit-label');

// Status
const errorMessage = document.getElementById('error-message');
const loading = document.getElementById('loading');

// Current weather card
const weatherCard = document.getElementById('weather-card');
const cityNameEl = document.getElementById('city-name');
const currentDateEl = document.getElementById('current-date');
const tempEl = document.getElementById('temp');
const tempUnitLabelEl = document.getElementById('temp-unit-label');
const descriptionEl = document.getElementById('description');
const humidityEl = document.getElementById('humidity');
const windSpeedEl = document.getElementById('wind-speed');
const feelsLikeEl = document.getElementById('feels-like');
const sunriseEl = document.getElementById('sunrise');
const sunsetEl = document.getElementById('sunset');
const pressureEl = document.getElementById('pressure');
const visibilityEl = document.getElementById('visibility');
const addFavoriteBtn = document.getElementById('add-favorite-btn');

// Hourly & daily
const hourlySection = document.getElementById('hourly-section');
const hourlyCards = document.getElementById('hourly-cards');
const forecastSection = document.getElementById('forecast-section');
const forecastCards = document.getElementById('forecast-cards');

// Favorites
const favoritesList = document.getElementById('favorites-list');

// Map
const mapCard = document.getElementById('map-card');
const lottiePlayer = document.getElementById('weather-lottie');


let unit = localStorage.getItem('weatherUnit') || 'metric'; // 'metric' or 'imperial'
let lastCoords = null; // { lat, lon }
let lastCityLabel = ''; // "City, Country"
let favorites = [];
let map = null;
let mapMarker = null;

// Animated icon map (Lottie URLs)
const lottieMap = {
    clear: 'https://assets9.lottiefiles.com/packages/lf20_y8kphsic.json',
    clouds: 'https://assets9.lottiefiles.com/packages/lf20_VAmWRg.json',
    rain: 'https://assets9.lottiefiles.com/packages/lf20_rpCSl9.json',
    drizzle: 'https://assets9.lottiefiles.com/packages/lf20_rpCSl9.json',
    snow: 'https://assets9.lottiefiles.com/packages/lf20_E3Jz2k.json',
    thunderstorm: 'https://assets9.lottiefiles.com/packages/lf20_xqlugd3m.json',
    mist: 'https://assets9.lottiefiles.com/packages/lf20_wq6zaz1p.json',
    smoke: 'https://assets9.lottiefiles.com/packages/lf20_wq6zaz1p.json',
    haze: 'https://assets9.lottiefiles.com/packages/lf20_wq6zaz1p.json',
    fog: 'https://assets9.lottiefiles.com/packages/lf20_wq6zaz1p.json'
};


window.addEventListener('load', () => {
    console.log('=== Weather Dashboard Loaded ===');
    console.log('API Key configured:', !!API_KEY);

    initUnitToggle();
    initDarkMode();
    loadFavoritesFromStorage();
    renderFavorites();
});

// =====================
// Event Listeners
// =====================

searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const raw = cityInput.value.trim();
    if (!raw) {
        showError('Please enter a city name (e.g. "Chicago, IL").');
        return;
    }
    const formatted = formatCityInput(raw);
    getWeatherByCity(formatted);
});

unitToggleCheckbox.addEventListener('change', (e) => {
    unit = e.target.checked ? 'imperial' : 'metric';
    unitLabel.textContent = e.target.checked ? '°F' : '°C';
    tempUnitLabelEl.textContent = e.target.checked ? 'F' : 'C';
    localStorage.setItem('weatherUnit', unit);

    // Refresh last location with new units, if available
    if (lastCoords) {
        getWeatherByCoords(lastCoords.lat, lastCoords.lon);
    } else if (lastCityLabel) {
        getWeatherByCity(lastCityLabel);
    }
});

darkToggleBtn.addEventListener('click', () => {
    document.body.classList.toggle('dark');
    const isDark = document.body.classList.contains('dark');
    darkToggleBtn.textContent = isDark ? '☀️' : '🌙';
    localStorage.setItem('weatherDarkMode', isDark ? '1' : '0');
});

useLocationBtn.addEventListener('click', () => {
    if (!navigator.geolocation) {
        showError('Geolocation is not supported in this browser.');
        return;
    }

    showLoading();
    navigator.geolocation.getCurrentPosition(
        (pos) => {
            const { latitude, longitude } = pos.coords;
            getWeatherByCoords(latitude, longitude);
        },
        (err) => {
            hideLoading();
            console.error('Geolocation error:', err);
            showError('Unable to get your location. Please allow location access or search manually.');
        }
    );
});

addFavoriteBtn.addEventListener('click', () => {
    if (!lastCityLabel || !lastCoords) {
        showError('Search a city first before saving it as a favorite.');
        return;
    }
    addFavorite(lastCityLabel, lastCoords.lat, lastCoords.lon);
});

// Favorites click (load / remove)
favoritesList.addEventListener('click', (e) => {
    const li = e.target.closest('.favorite-item');
    if (!li) return;

    const index = parseInt(li.dataset.index, 10);

    if (e.target.classList.contains('favorite-remove')) {
        // Remove favorite
        favorites.splice(index, 1);
        saveFavoritesToStorage();
        renderFavorites();
        return;
    }

    // Load favorite
    const fav = favorites[index];
    if (fav && fav.lat != null && fav.lon != null) {
        getWeatherByCoords(fav.lat, fav.lon, fav.name);
    }
});

// =====================
// Initialization Helpers
// =====================

function initUnitToggle() {
    const isImperial = unit === 'imperial';
    unitToggleCheckbox.checked = isImperial;
    unitLabel.textContent = isImperial ? '°F' : '°C';
    tempUnitLabelEl.textContent = isImperial ? 'F' : 'C';
}

function initDarkMode() {
    const stored = localStorage.getItem('weatherDarkMode');
    const isDarkStored = stored === '1';
    if (isDarkStored) {
        document.body.classList.add('dark');
        darkToggleBtn.textContent = '☀️';
    } else {
        darkToggleBtn.textContent = '🌙';
    }
}

function formatCityInput(input) {
    // Support "City" and "City, ST" and "City, Country"
    if (!input.includes(',')) return input;

    const [cityPart, regionPart] = input.split(',').map(s => s.trim());
    if (!regionPart) return cityPart;

    // If region is 2 letters, assume US state
    if (regionPart.length === 2) {
        return `${cityPart},${regionPart},US`;
    }

    return `${cityPart},${regionPart}`;
}

// =====================
// Fetch Weather
// =====================

async function getWeatherByCity(cityQuery) {
    try {
        showLoading();
        hideError();
        hideAllData();

        const weatherUrl = `${WEATHER_URL}?q=${encodeURIComponent(cityQuery)}&appid=${API_KEY}&units=${unit}`;
        console.log('Weather URL:', weatherUrl);

        const weatherResponse = await fetch(weatherUrl);
        if (!weatherResponse.ok) {
            await handleHttpError(weatherResponse);
            return;
        }

        const weatherData = await weatherResponse.json();
        console.log('Weather data:', weatherData);

        const { lat, lon } = weatherData.coord || {};
        if (lat == null || lon == null) {
            throw new Error('Location coordinates are missing from API response.');
        }

        const forecastData = await fetchForecast(lat, lon);
        lastCoords = { lat, lon };
        lastCityLabel = `${weatherData.name}, ${weatherData.sys.country}`;

        renderWeather(weatherData, forecastData);
    } catch (err) {
        console.error('Error fetching weather by city:', err);
        showError(err.message || 'Failed to fetch weather data.');
    } finally {
        hideLoading();
    }
}

async function getWeatherByCoords(lat, lon, labelOverride) {
    try {
        showLoading();
        hideError();
        hideAllData();

        const weatherUrl = `${WEATHER_URL}?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=${unit}`;
        console.log('Weather URL:', weatherUrl);

        const weatherResponse = await fetch(weatherUrl);
        if (!weatherResponse.ok) {
            await handleHttpError(weatherResponse);
            return;
        }

        const weatherData = await weatherResponse.json();
        console.log('Weather data (coords):', weatherData);

        const forecastData = await fetchForecast(lat, lon);
        lastCoords = { lat, lon };
        lastCityLabel = labelOverride || `${weatherData.name}, ${weatherData.sys.country}`;

        renderWeather(weatherData, forecastData);
    } catch (err) {
        console.error('Error fetching weather by coords:', err);
        showError(err.message || 'Failed to fetch weather data.');
    } finally {
        hideLoading();
    }
}

async function fetchForecast(lat, lon) {
    const forecastUrl = `${FORECAST_URL}?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=${unit}`;
    console.log('Forecast URL:', forecastUrl);

    const forecastResponse = await fetch(forecastUrl);
    if (!forecastResponse.ok) {
        await handleHttpError(forecastResponse);
        return null;
    }

    const forecastData = await forecastResponse.json();
    console.log('Forecast data:', forecastData);
    return forecastData;
}

async function handleHttpError(response) {
    const errorData = await response.json().catch(() => ({}));
    console.log('Error response:', response.status, errorData);

    if (response.status === 404) {
        throw new Error('City not found. Please check the spelling and try again.');
    } else if (response.status === 401) {
        throw new Error('API key unauthorized. Double-check your OpenWeatherMap API key.');
    } else {
        throw new Error(`Unable to fetch data (Error ${response.status}: ${errorData.message || 'Unknown error'}).`);
    }
}

// =====================
// Render Functions
// =====================

function renderWeather(weatherData, forecastData) {
    if (!weatherData) return;

    // City & date
    cityNameEl.textContent = `${weatherData.name}, ${weatherData.sys.country}`;
    currentDateEl.textContent = new Date().toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });

    // Current conditions
    tempEl.textContent = Math.round(weatherData.main.temp);
    tempUnitLabelEl.textContent = unit === 'metric' ? 'C' : 'F';

    const mainWeather = weatherData.weather?.[0]?.main?.toLowerCase() || '';
    const desc = weatherData.weather?.[0]?.description || '';
    descriptionEl.textContent = desc;

    humidityEl.textContent = `${weatherData.main.humidity}%`;
    windSpeedEl.textContent = `${weatherData.wind.speed.toFixed(1)} ${unit === 'metric' ? 'm/s' : 'mph'}`;
    feelsLikeEl.textContent = `${Math.round(weatherData.main.feels_like)}°${unit === 'metric' ? 'C' : 'F'}`;
    pressureEl.textContent = `${weatherData.main.pressure} hPa`;
    visibilityEl.textContent = `${(weatherData.visibility || 0) / 1000} km`;

    sunriseEl.textContent = formatTime(weatherData.sys.sunrise, weatherData.timezone);
    sunsetEl.textContent = formatTime(weatherData.sys.sunset, weatherData.timezone);

    // Lottie animated icon
    const animSrc = lottieMap[mainWeather] || lottieMap.clear;
    if (lottiePlayer) {
        lottiePlayer.setAttribute('src', animSrc);
        // autoplay is on; no need to call play()
    }

    // Map
    if (weatherData.coord) {
        updateMap(weatherData.coord.lat, weatherData.coord.lon, weatherData.name);
    }

    // Forecasts
    if (forecastData && Array.isArray(forecastData.list)) {
        updateHourly(forecastData.list);
        updateDaily(forecastData.list);
    }

    // Show cards
    weatherCard.classList.remove('hidden');
    hourlySection.classList.remove('hidden');
    forecastSection.classList.remove('hidden');
    mapCard.classList.remove('hidden');
}

function updateHourly(list) {
    clearElement(hourlyCards);
    if (!Array.isArray(list)) return;

    const nowTs = Date.now() / 1000;
    const upcoming = list
        .filter(item => item.dt > nowTs)
        .slice(0, 8); // next ~24 hours (3-hour intervals)

    upcoming.forEach(item => {
        const time = formatHour(item.dt, item.timezone);
        const iconCode = item.weather?.[0]?.icon;
        const iconUrl = iconCode
            ? `https://openweathermap.org/img/wn/${iconCode}.png`
            : '';

        const tempVal = Math.round(item.main.temp);

        const card = document.createElement('div');
        card.className = 'hour-card';
        card.innerHTML = `
            <div class="hour-time">${time}</div>
            ${iconUrl ? `<img class="hour-icon" src="${iconUrl}" alt="">` : ''}
            <div class="hour-temp">${tempVal}°</div>
        `;
        hourlyCards.appendChild(card);
    });
}

function updateDaily(list) {
    clearElement(forecastCards);
    if (!Array.isArray(list)) return;

    const dailyMap = {};

    list.forEach(item => {
        const date = new Date(item.dt * 1000);
        const ymd = date.toISOString().split('T')[0];

        if (!dailyMap[ymd]) {
            dailyMap[ymd] = {
                temps: [],
                icons: [],
                date
            };
        }
        dailyMap[ymd].temps.push(item.main.temp);
        dailyMap[ymd].icons.push(item.weather?.[0]?.icon);
    });

    const days = Object.values(dailyMap)
        .sort((a, b) => a.date - b.date)
        .slice(0, 5);

    days.forEach(day => {
        const min = Math.round(Math.min(...day.temps));
        const max = Math.round(Math.max(...day.temps));
        const iconCode = day.icons[Math.floor(day.icons.length / 2)] || day.icons[0];
        const iconUrl = iconCode
            ? `https://openweathermap.org/img/wn/${iconCode}.png`
            : '';

        const weekday = day.date.toLocaleDateString('en-US', { weekday: 'short' });

        const card = document.createElement('div');
        card.className = 'forecast-card';
        card.innerHTML = `
            <div class="forecast-day">${weekday}</div>
            ${iconUrl ? `<img class="forecast-icon" src="${iconUrl}" alt="">` : ''}
            <div class="forecast-temp">${min}° / ${max}°</div>
        `;
        forecastCards.appendChild(card);
    });
}

// =====================
// Map (Leaflet)
// =====================

function updateMap(lat, lon, label) {
    if (typeof L === 'undefined') {
        console.warn('Leaflet is not loaded.');
        return;
    }

    if (!map) {
        map = L.map('map').setView([lat, lon], 10);

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; OpenStreetMap contributors'
        }).addTo(map);

        mapMarker = L.marker([lat, lon]).addTo(map);
    } else {
        map.setView([lat, lon], 10);
        mapMarker.setLatLng([lat, lon]);
    }

    if (label) {
        mapMarker.bindPopup(label).openPopup();
    }
}

// =====================
// Favorites
// =====================

function loadFavoritesFromStorage() {
    try {
        const stored = localStorage.getItem('weatherFavorites');
        favorites = stored ? JSON.parse(stored) : [];
        if (!Array.isArray(favorites)) favorites = [];
    } catch (e) {
        console.error('Error parsing favorites from storage:', e);
        favorites = [];
    }
}

function saveFavoritesToStorage() {
    localStorage.setItem('weatherFavorites', JSON.stringify(favorites));
}

function renderFavorites() {
    clearElement(favoritesList);
    if (!favorites.length) {
        const empty = document.createElement('li');
        empty.textContent = 'No favorites yet.';
        empty.style.opacity = '0.7';
        favoritesList.appendChild(empty);
        return;
    }

    favorites.forEach((fav, index) => {
        const li = document.createElement('li');
        li.className = 'favorite-item';
        li.dataset.index = index;

        li.innerHTML = `
            <span class="favorite-name">${fav.name}</span>
            <button class="favorite-remove" title="Remove">&times;</button>
        `;
        favoritesList.appendChild(li);
    });
}

function addFavorite(name, lat, lon) {
    const exists = favorites.some(
        (f) => f.name.toLowerCase() === name.toLowerCase()
    );
    if (exists) {
        showError('This city is already in your favorites.');
        return;
    }

    favorites.push({ name, lat, lon });
    saveFavoritesToStorage();
    renderFavorites();
}

// =====================
// UI Helpers
// =====================

function showLoading() {
    loading.classList.add('show');
}

function hideLoading() {
    loading.classList.remove('show');
}

function showError(message) {
    errorMessage.textContent = message;
    errorMessage.classList.add('show');

    setTimeout(() => {
        hideError();
    }, 8000);
}

function hideError() {
    errorMessage.classList.remove('show');
}

function hideAllData() {
    // Keep cards visible state controlled by renderWeather
    // but we can clear previous lists if needed
}

function clearElement(el) {
    while (el.firstChild) {
        el.removeChild(el.firstChild);
    }
}

// =====================
// Formatting Helpers
// =====================

function formatTime(unixSeconds, timezoneOffsetSeconds) {
    // timezoneOffsetSeconds is optional; if not provided, just use local
    const date = new Date(unixSeconds * 1000);
    return date.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit'
    });
}

function formatHour(unixSeconds) {
    const date = new Date(unixSeconds * 1000);
    return date.toLocaleTimeString('en-US', {
        hour: 'numeric',
        hour12: true
    });
}
