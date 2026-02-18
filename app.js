const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";

const searchForm = document.getElementById("search-form");
const cityInput = document.getElementById("city-input");
const geoBtn = document.getElementById("geo-btn");
const errorMsg = document.getElementById("error-msg");
const loading = document.getElementById("loading");
const weatherContent = document.getElementById("weather-content");

// WMO Weather interpretation codes mapped to emoji and description
const WMO_CODES = {
  0: { icon: "\u2600\uFE0F", description: "Clear sky" },
  1: { icon: "\uD83C\uDF24\uFE0F", description: "Mainly clear" },
  2: { icon: "\u26C5", description: "Partly cloudy" },
  3: { icon: "\u2601\uFE0F", description: "Overcast" },
  45: { icon: "\uD83C\uDF2B\uFE0F", description: "Foggy" },
  48: { icon: "\uD83C\uDF2B\uFE0F", description: "Depositing rime fog" },
  51: { icon: "\uD83C\uDF26\uFE0F", description: "Light drizzle" },
  53: { icon: "\uD83C\uDF26\uFE0F", description: "Moderate drizzle" },
  55: { icon: "\uD83C\uDF26\uFE0F", description: "Dense drizzle" },
  56: { icon: "\uD83C\uDF28\uFE0F", description: "Light freezing drizzle" },
  57: { icon: "\uD83C\uDF28\uFE0F", description: "Dense freezing drizzle" },
  61: { icon: "\uD83C\uDF27\uFE0F", description: "Slight rain" },
  63: { icon: "\uD83C\uDF27\uFE0F", description: "Moderate rain" },
  65: { icon: "\uD83C\uDF27\uFE0F", description: "Heavy rain" },
  66: { icon: "\uD83C\uDF28\uFE0F", description: "Light freezing rain" },
  67: { icon: "\uD83C\uDF28\uFE0F", description: "Heavy freezing rain" },
  71: { icon: "\uD83C\uDF28\uFE0F", description: "Slight snowfall" },
  73: { icon: "\uD83C\uDF28\uFE0F", description: "Moderate snowfall" },
  75: { icon: "\uD83C\uDF28\uFE0F", description: "Heavy snowfall" },
  77: { icon: "\u2744\uFE0F", description: "Snow grains" },
  80: { icon: "\uD83C\uDF26\uFE0F", description: "Slight rain showers" },
  81: { icon: "\uD83C\uDF26\uFE0F", description: "Moderate rain showers" },
  82: { icon: "\u26C8\uFE0F", description: "Violent rain showers" },
  85: { icon: "\uD83C\uDF28\uFE0F", description: "Slight snow showers" },
  86: { icon: "\uD83C\uDF28\uFE0F", description: "Heavy snow showers" },
  95: { icon: "\u26A1", description: "Thunderstorm" },
  96: { icon: "\u26A1", description: "Thunderstorm with slight hail" },
  99: { icon: "\u26A1", description: "Thunderstorm with heavy hail" },
};

function getWeatherInfo(code) {
  return WMO_CODES[code] || { icon: "\u2753", description: "Unknown" };
}

function showError(message) {
  errorMsg.textContent = message;
  errorMsg.classList.remove("hidden");
  weatherContent.classList.add("hidden");
}

function hideError() {
  errorMsg.classList.add("hidden");
}

function showLoading() {
  loading.classList.remove("hidden");
  weatherContent.classList.add("hidden");
  hideError();
}

function hideLoading() {
  loading.classList.add("hidden");
}

async function geocodeCity(name) {
  const url = `${GEOCODING_URL}?name=${encodeURIComponent(name)}&count=1&language=en&format=json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("Geocoding request failed");
  const data = await res.json();
  if (!data.results || data.results.length === 0) {
    throw new Error(`No results found for "${name}"`);
  }
  const loc = data.results[0];
  return {
    name: loc.name,
    country: loc.country || "",
    admin1: loc.admin1 || "",
    latitude: loc.latitude,
    longitude: loc.longitude,
  };
}

async function fetchWeather(lat, lon) {
  const params = new URLSearchParams({
    latitude: lat,
    longitude: lon,
    current: [
      "temperature_2m",
      "relative_humidity_2m",
      "apparent_temperature",
      "weather_code",
      "surface_pressure",
      "wind_speed_10m",
      "uv_index",
      "visibility",
    ].join(","),
    hourly: ["temperature_2m", "weather_code"].join(","),
    daily: ["weather_code", "temperature_2m_max", "temperature_2m_min"].join(","),
    timezone: "auto",
    forecast_days: 7,
  });

  const res = await fetch(`${FORECAST_URL}?${params}`);
  if (!res.ok) throw new Error("Weather request failed");
  return res.json();
}

function renderCurrent(data, location) {
  const c = data.current;

  document.getElementById("location-name").textContent = location.name;
  const detail = [location.admin1, location.country].filter(Boolean).join(", ");
  document.getElementById("location-detail").textContent = detail;

  const info = getWeatherInfo(c.weather_code);
  document.getElementById("current-icon").textContent = info.icon;
  document.getElementById("current-temperature").textContent = Math.round(c.temperature_2m);
  document.getElementById("current-description").textContent = info.description;
  document.getElementById("current-humidity").textContent = `${c.relative_humidity_2m}%`;
  document.getElementById("current-wind").textContent = `${c.wind_speed_10m} km/h`;
  document.getElementById("current-pressure").textContent = `${Math.round(c.surface_pressure)} hPa`;
  document.getElementById("current-feels-like").textContent = `${Math.round(c.apparent_temperature)}\u00B0C`;
  document.getElementById("current-uv").textContent = c.uv_index != null ? c.uv_index.toFixed(1) : "N/A";
  document.getElementById("current-visibility").textContent =
    c.visibility != null ? `${(c.visibility / 1000).toFixed(1)} km` : "N/A";
}

function renderHourly(data) {
  const container = document.getElementById("hourly-container");
  container.innerHTML = "";

  const now = new Date();
  const times = data.hourly.time;
  const temps = data.hourly.temperature_2m;
  const codes = data.hourly.weather_code;

  // Find the index of the current hour and show next 24 hours
  let startIdx = 0;
  for (let i = 0; i < times.length; i++) {
    if (new Date(times[i]) >= now) {
      startIdx = i;
      break;
    }
  }

  const count = Math.min(24, times.length - startIdx);
  for (let i = startIdx; i < startIdx + count; i++) {
    const date = new Date(times[i]);
    const hour = date.getHours();
    const label = i === startIdx ? "Now" : `${hour}:00`;
    const info = getWeatherInfo(codes[i]);

    const el = document.createElement("div");
    el.className = "hourly-item";
    el.innerHTML = `
      <div class="time">${label}</div>
      <div class="icon">${info.icon}</div>
      <div class="temp">${Math.round(temps[i])}&deg;</div>
    `;
    container.appendChild(el);
  }
}

function renderDaily(data) {
  const container = document.getElementById("daily-container");
  container.innerHTML = "";

  const days = data.daily.time;
  const codes = data.daily.weather_code;
  const highs = data.daily.temperature_2m_max;
  const lows = data.daily.temperature_2m_min;

  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  for (let i = 0; i < days.length; i++) {
    const date = new Date(days[i] + "T00:00:00");
    const label = i === 0 ? "Today" : dayNames[date.getDay()];
    const info = getWeatherInfo(codes[i]);

    const el = document.createElement("div");
    el.className = "daily-item";
    el.innerHTML = `
      <span class="day">${label}</span>
      <span class="icon">${info.icon}</span>
      <span class="temps">
        <span class="high">${Math.round(highs[i])}&deg;</span>
        <span class="low">${Math.round(lows[i])}&deg;</span>
      </span>
    `;
    container.appendChild(el);
  }
}

async function loadWeather(location) {
  showLoading();
  try {
    const data = await fetchWeather(location.latitude, location.longitude);
    renderCurrent(data, location);
    renderHourly(data);
    renderDaily(data);
    hideLoading();
    weatherContent.classList.remove("hidden");
  } catch (err) {
    hideLoading();
    showError(err.message);
  }
}

async function handleSearch(cityName) {
  showLoading();
  try {
    const location = await geocodeCity(cityName);
    await loadWeather(location);
  } catch (err) {
    hideLoading();
    showError(err.message);
  }
}

searchForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const city = cityInput.value.trim();
  if (city) handleSearch(city);
});

geoBtn.addEventListener("click", () => {
  if (!navigator.geolocation) {
    showError("Geolocation is not supported by your browser.");
    return;
  }

  showLoading();
  navigator.geolocation.getCurrentPosition(
    (position) => {
      const location = {
        name: "Your Location",
        country: "",
        admin1: "",
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      };
      loadWeather(location);
    },
    () => {
      hideLoading();
      showError("Unable to retrieve your location. Please allow location access.");
    }
  );
});

// Load a default city on start
handleSearch("New York");
