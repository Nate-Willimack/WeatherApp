// OpenWeatherMap API Configuration
const API_KEY = 'da4e65cbe4d17b9edfb4083af5a1c482'; // Using Main API key
const API_URL = 'https://api.openweathermap.org/data/2.5/weather';

// DOM Elements
const searchForm = document.getElementById('search-form');
const cityInput = document.getElementById('city-input');
const weatherCard = document.getElementById('weather-card');
const errorMessage = document.getElementById('error-message');
const loading = document.getElementById('loading');

// Weather data elements
const cityName = document.getElementById('city-name');
const currentDate = document.getElementById('current-date');
const weatherIcon = document.getElementById('weather-icon');
const temp = document.getElementById('temp');
const description = document.getElementById('description');
const humidity = document.getElementById('humidity');
const windSpeed = document.getElementById('wind-speed');
const feelsLike = document.getElementById('feels-like');

// Event Listener
searchForm.addEventListener('submit', handleSearch);

// Handle search form submission
async function handleSearch(e) {
    e.preventDefault();
    
    const city = cityInput.value.trim();
    
    if (!city) {
        showError('Please enter a city name');
        return;
    }
    
    await getWeatherData(city);
}

// Fetch weather data from API
async function getWeatherData(city) {
    try {
        // Show loading, hide previous results and errors
        showLoading();
        hideError();
        hideWeatherCard();
        
        console.log('Fetching weather for:', city);
        console.log('Using API Key:', API_KEY);
        
        const requestUrl = `${API_URL}?q=${city}&appid=${API_KEY}&units=metric`;
        console.log('Request URL:', requestUrl);
        
        // Make API request
        const response = await fetch(requestUrl);
        
        console.log('Response status:', response.status);
        console.log('Response OK:', response.ok);
        
        // Check if response is successful
        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            console.log('Error response:', errorData);
            
            if (response.status === 404) {
                throw new Error('City not found. Please check the spelling and try again.');
            } else if (response.status === 401) {
                throw new Error('API key issue detected. The key shows as active but may need more time. Please wait 5-10 more minutes or try refreshing the API key page.');
            } else {
                throw new Error(`Unable to fetch weather data (Error ${response.status}: ${errorData.message || 'Unknown error'}). Please try again later.`);
            }
        }
        
        const data = await response.json();
        console.log('Weather data received:', data);
        
        // Hide loading and display weather data
        hideLoading();
        displayWeatherData(data);
        
    } catch (error) {
        hideLoading();
        showError(error.message);
        console.error('Error fetching weather data:', error);
    }
}

// Display weather data on the page
function displayWeatherData(data) {
    // Update city name and country
    cityName.textContent = `${data.name}, ${data.sys.country}`;
    
    // Update current date
    const date = new Date();
    currentDate.textContent = date.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
    
    // Update weather icon
    const iconCode = data.weather[0].icon;
    weatherIcon.src = `https://openweathermap.org/img/wn/${iconCode}@2x.png`;
    weatherIcon.alt = data.weather[0].description;
    
    // Update temperature
    temp.textContent = Math.round(data.main.temp);
    
    // Update weather description
    description.textContent = data.weather[0].description;
    
    // Update weather details
    humidity.textContent = `${data.main.humidity}%`;
    windSpeed.textContent = `${data.wind.speed} m/s`;
    feelsLike.textContent = `${Math.round(data.main.feels_like)}°C`;
    
    // Show weather card
    showWeatherCard();
}

// UI Helper Functions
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

function showWeatherCard() {
    weatherCard.classList.remove('hidden');
}

function hideWeatherCard() {
    weatherCard.classList.add('hidden');
}

// Test API key on page load
window.addEventListener('load', () => {
    console.log('=== Weather Dashboard Loaded ===');
    console.log('API Key configured:', API_KEY ? 'Yes' : 'No');
    console.log('Full API Key:', API_KEY);
    console.log('API URL:', API_URL);
});
