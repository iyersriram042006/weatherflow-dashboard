/**
 * WeatherFlow Dashboard — script.js
 * ───────────────────────────────────────────────────────────────────────────
 * 🔑  Replace the value of API_KEY below with your OpenWeatherMap API key.
 *     Get a free key at: https://openweathermap.org/api
 * ───────────────────────────────────────────────────────────────────────────
 */

const API_KEY = 'YOUR_API_KEY_HERE';   // ← Insert your OpenWeatherMap API key here
const BASE_URL = 'https://api.openweathermap.org/data/2.5';
const ICON_URL = (code) => `https://openweathermap.org/img/wn/${code}@2x.png`;
const MAX_HISTORY = 6;

// ── DOM references ──────────────────────────────────────────────────────────
const searchInput = document.getElementById('search-input');
const searchBtn = document.getElementById('search-btn');
const locationBtn = document.getElementById('location-btn');
const weatherSection = document.getElementById('weather-section');
const loadingSection = document.getElementById('loading-section');
const errorBanner = document.getElementById('error-banner');
const historySection = document.getElementById('search-history-section');
const historyContainer = document.getElementById('search-history-container');

let tempChartInstance = null;

// ── Utility helpers ─────────────────────────────────────────────────────────

/**
 * Format a Unix timestamp to a readable time string.
 * @param {number} unixTs  - Unix timestamp (seconds)
 * @param {number} tzOffset - Timezone offset in seconds
 * @returns {string} e.g. "6:42 AM"
 */
function formatTime(unixTs, tzOffset) {
  const date = new Date((unixTs + tzOffset) * 1000);
  return date.toUTCString().match(/\d{2}:\d{2}/)[0];
}

/**
 * Format a Unix timestamp to a short day label.
 * @param {number} unixTs - Unix timestamp (seconds)
 * @returns {string} e.g. "Mon", "Tue"
 */
function formatDay(unixTs) {
  return new Date(unixTs * 1000).toLocaleDateString('en-US', { weekday: 'short' });
}

/**
 * Convert wind degrees to compass direction.
 * @param {number} deg
 * @returns {string} e.g. "NNE"
 */
function degToCompass(deg) {
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  return dirs[Math.round(deg / 22.5) % 16];
}

// ── State management ────────────────────────────────────────────────────────

/** Show the loading overlay and hide other sections. */
function showLoading() {
  loadingSection.classList.remove('hidden');
  loadingSection.classList.add('flex');
  weatherSection.classList.add('hidden');
  hideError();
}

/** Hide the loading overlay. */
function hideLoading() {
  loadingSection.classList.add('hidden');
  loadingSection.classList.remove('flex');
}

/**
 * Display an error message.
 * @param {string} message - Human-readable error text
 */
function showError(message) {
  errorBanner.textContent = `⚠️  ${message}`;
  errorBanner.classList.remove('hidden');
  weatherSection.classList.add('hidden');
}

/** Hide the error banner. */
function hideError() {
  errorBanner.classList.add('hidden');
  errorBanner.textContent = '';
}

// ── API calls ───────────────────────────────────────────────────────────────

/**
 * Fetch current weather data for a city.
 * @param {string} city
 * @returns {Promise<Object>} OpenWeatherMap /weather response
 */
async function fetchWeatherData(city) {
  const url = `${BASE_URL}/weather?q=${encodeURIComponent(city)}&units=metric&appid=${API_KEY}`;
  const res = await fetch(url);
  if (!res.ok) {
    if (res.status === 404) throw new Error(`City "${city}" not found. Check the spelling and try again.`);
    if (res.status === 401) throw new Error('Invalid API key. Please insert your OpenWeatherMap API key in script.js.');
    throw new Error(`Weather service error (${res.status}). Please try again.`);
  }
  return res.json();
}

/**
 * Fetch current weather data by geographic coordinates.
 * @param {number} lat
 * @param {number} lon
 * @returns {Promise<Object>} OpenWeatherMap /weather response
 */
async function fetchWeatherByCoords(lat, lon) {
  const url = `${BASE_URL}/weather?lat=${lat}&lon=${lon}&units=metric&appid=${API_KEY}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch weather (${res.status}).`);
  return res.json();
}

/**
 * Fetch 5-day / 3-hour forecast data for a city.
 * @param {string} city
 * @returns {Promise<Object>} OpenWeatherMap /forecast response
 */
async function fetchForecastData(city) {
  const url = `${BASE_URL}/forecast?q=${encodeURIComponent(city)}&units=metric&appid=${API_KEY}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Forecast fetch failed (${res.status}).`);
  return res.json();
}

/**
 * Fetch forecast data by geographic coordinates.
 * @param {number} lat
 * @param {number} lon
 * @returns {Promise<Object>} OpenWeatherMap /forecast response
 */
async function fetchForecastByCoords(lat, lon) {
  const url = `${BASE_URL}/forecast?lat=${lat}&lon=${lon}&units=metric&appid=${API_KEY}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Forecast fetch failed (${res.status}).`);
  return res.json();
}

// ── UI update functions ─────────────────────────────────────────────────────

/**
 * Populate the main weather card with current weather data.
 * @param {Object} data - OpenWeatherMap /weather JSON
 */
function updateWeatherUI(data) {
  document.getElementById('city-name').textContent = data.name;
  document.getElementById('country-code').textContent = `(${data.sys.country})`;
  document.getElementById('temperature').textContent = Math.round(data.main.temp);
  document.getElementById('feels-like').textContent = `Feels like ${Math.round(data.main.feels_like)}°C`;
  document.getElementById('weather-description').textContent = data.weather[0].description;
  document.getElementById('weather-icon').src = ICON_URL(data.weather[0].icon);
  document.getElementById('weather-icon').alt = data.weather[0].description;
  document.getElementById('humidity').textContent = `${data.main.humidity}%`;
  document.getElementById('wind-speed').textContent = `${(data.wind.speed * 3.6).toFixed(1)} km/h`;
  document.getElementById('visibility').textContent = data.visibility ? `${(data.visibility / 1000).toFixed(1)} km` : 'N/A';
  document.getElementById('pressure').textContent = `${data.main.pressure} hPa`;
  document.getElementById('sunrise').textContent = formatTime(data.sys.sunrise, data.timezone);
  document.getElementById('sunset').textContent = formatTime(data.sys.sunset, data.timezone);
  document.getElementById('wind-direction').textContent = degToCompass(data.wind.deg ?? 0);
  document.getElementById('local-time').textContent = `Local time: ${formatTime(Math.floor(Date.now() / 1000), data.timezone)} UTC`;

  weatherSection.classList.remove('hidden');
  weatherSection.classList.add('fade-in');
}

/**
 * Build the 5-day forecast card grid.
 * Selects one entry per day (around noon) from the 3-hour intervals.
 * @param {Object} forecastData - OpenWeatherMap /forecast JSON
 */
function renderForecast(forecastData) {
  const container = document.getElementById('forecast-container');
  container.innerHTML = '';

  // Pick one entry per day (skip today, take next 5)
  const daily = {};
  forecastData.list.forEach((item) => {
    const day = new Date(item.dt * 1000).toDateString();
    if (!daily[day]) daily[day] = item;
  });

  const days = Object.values(daily).slice(0, 5);

  days.forEach((item) => {
    const card = document.createElement('div');
    card.className = 'forecast-card p-3 flex flex-col items-center gap-1 text-center fade-in';
    card.innerHTML = `
      <p class="text-white/50 text-xs font-semibold uppercase tracking-wider">${formatDay(item.dt)}</p>
      <img src="${ICON_URL(item.weather[0].icon)}" alt="${item.weather[0].description}" class="w-12 h-12" />
      <p class="text-white font-bold text-lg">${Math.round(item.main.temp)}°C</p>
      <p class="text-white/40 text-xs capitalize leading-tight">${item.weather[0].description}</p>
      <div class="flex gap-1 text-xs mt-1">
        <span class="text-blue-300">💧 ${item.main.humidity}%</span>
      </div>
    `;
    container.appendChild(card);
  });
}

/**
 * Render or update the temperature trend line chart using Chart.js.
 * Shows the next 8 forecast intervals (~24 hours).
 * @param {Object} forecastData - OpenWeatherMap /forecast JSON
 */
function renderTemperatureChart(forecastData) {
  const items = forecastData.list.slice(0, 8);
  const labels = items.map((item) =>
    new Date(item.dt * 1000).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })
  );
  const temps = items.map((item) => Math.round(item.main.temp));
  const feelsLike = items.map((item) => Math.round(item.main.feels_like));

  const ctx = document.getElementById('temp-chart').getContext('2d');

  if (tempChartInstance) tempChartInstance.destroy();

  tempChartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Temperature (°C)',
          data: temps,
          borderColor: '#7c3aed',
          backgroundColor: 'rgba(124,58,237,0.15)',
          borderWidth: 2.5,
          pointBackgroundColor: '#7c3aed',
          pointRadius: 4,
          pointHoverRadius: 6,
          fill: true,
          tension: 0.4,
        },
        {
          label: 'Feels Like (°C)',
          data: feelsLike,
          borderColor: '#38bdf8',
          backgroundColor: 'rgba(56,189,248,0.08)',
          borderWidth: 2,
          borderDash: [6, 3],
          pointBackgroundColor: '#38bdf8',
          pointRadius: 3,
          pointHoverRadius: 5,
          fill: false,
          tension: 0.4,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          labels: {
            color: 'rgba(255,255,255,0.6)',
            font: { family: 'Inter', size: 11 },
            boxWidth: 12,
            padding: 12,
          },
        },
        tooltip: {
          backgroundColor: 'rgba(15,12,41,0.9)',
          titleColor: '#fff',
          bodyColor: 'rgba(255,255,255,0.7)',
          borderColor: 'rgba(124,58,237,0.4)',
          borderWidth: 1,
          padding: 10,
          titleFont: { family: 'Inter', weight: '600' },
          bodyFont: { family: 'Inter' },
        },
      },
      scales: {
        x: {
          ticks: { color: 'rgba(255,255,255,0.45)', font: { family: 'Inter', size: 10 }, maxRotation: 30 },
          grid: { color: 'rgba(255,255,255,0.05)' },
        },
        y: {
          ticks: {
            color: 'rgba(255,255,255,0.45)',
            font: { family: 'Inter', size: 10 },
            callback: (v) => `${v}°`,
          },
          grid: { color: 'rgba(255,255,255,0.05)' },
        },
      },
    },
  });
}

// ── Search History ──────────────────────────────────────────────────────────

/**
 * Persist a city to the search history in localStorage.
 * Deduplicates and limits history to MAX_HISTORY entries.
 * @param {string} city
 */
function saveSearchHistory(city) {
  let history = getSearchHistory();
  history = history.filter((c) => c.toLowerCase() !== city.toLowerCase());
  history.unshift(city);
  if (history.length > MAX_HISTORY) history = history.slice(0, MAX_HISTORY);
  localStorage.setItem('wf_history', JSON.stringify(history));
}

/**
 * Retrieve search history from localStorage.
 * @returns {string[]}
 */
function getSearchHistory() {
  try {
    return JSON.parse(localStorage.getItem('wf_history')) || [];
  } catch {
    return [];
  }
}

/**
 * Render search history chips below the search bar.
 */
function renderSearchHistory() {
  const history = getSearchHistory();
  if (history.length === 0) {
    historySection.classList.add('hidden');
    return;
  }

  historySection.classList.remove('hidden');
  historyContainer.innerHTML = '';

  history.forEach((city) => {
    const chip = document.createElement('button');
    chip.className = 'history-chip text-xs text-white/70 font-medium px-3 py-1.5 rounded-full';
    chip.textContent = city;
    chip.setAttribute('aria-label', `Search ${city}`);
    chip.addEventListener('click', () => handleCitySearch(city));
    historyContainer.appendChild(chip);
  });
}

// ── Core orchestration ──────────────────────────────────────────────────────

/**
 * Main handler: fetch weather + forecast for a named city, then render UI.
 * @param {string} city
 */
async function handleCitySearch(city) {
  const trimmed = city.trim();
  if (!trimmed) {
    showError('Please enter a city name.');
    return;
  }

  showLoading();

  try {
    const [weatherData, forecastData] = await Promise.all([
      fetchWeatherData(trimmed),
      fetchForecastData(trimmed),
    ]);

    hideLoading();
    updateWeatherUI(weatherData);
    renderForecast(forecastData);
    renderTemperatureChart(forecastData);

    saveSearchHistory(weatherData.name);
    renderSearchHistory();
    searchInput.value = '';

  } catch (err) {
    hideLoading();
    showError(err.message || 'Something went wrong. Please try again.');
  }
}

/**
 * Handler: fetch weather + forecast by geolocation coordinates.
 * @param {number} lat
 * @param {number} lon
 */
async function handleCoordSearch(lat, lon) {
  showLoading();

  try {
    const [weatherData, forecastData] = await Promise.all([
      fetchWeatherByCoords(lat, lon),
      fetchForecastByCoords(lat, lon),
    ]);

    hideLoading();
    updateWeatherUI(weatherData);
    renderForecast(forecastData);
    renderTemperatureChart(forecastData);

    saveSearchHistory(weatherData.name);
    renderSearchHistory();

  } catch (err) {
    hideLoading();
    showError(err.message || 'Failed to fetch weather for your location.');
  }
}

/**
 * Request browser geolocation and trigger weather fetch.
 */
function handleLocationRequest() {
  if (!navigator.geolocation) {
    showError('Geolocation is not supported by your browser.');
    return;
  }

  showLoading();
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => handleCoordSearch(coords.latitude, coords.longitude),
    (err) => {
      hideLoading();
      if (err.code === err.PERMISSION_DENIED) {
        showError('Location access denied. Please allow location access and try again.');
      } else {
        showError('Unable to determine your location. Please search manually.');
      }
    }
  );
}

// ── Event listeners ─────────────────────────────────────────────────────────

searchBtn.addEventListener('click', () => handleCitySearch(searchInput.value));

searchInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') handleCitySearch(searchInput.value);
});

locationBtn.addEventListener('click', handleLocationRequest);

// ── Init ────────────────────────────────────────────────────────────────────

/** Initialize the app: render stored search history on page load. */
function init() {
  renderSearchHistory();
}

init();
