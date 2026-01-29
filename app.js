/**
 * Main application - ties together API, Scene, and UI
 */

import { API, Conditions } from './api.js';
import { Scene } from './scene.js';

const App = {
  currentLocation: null,
  currentData: null,

  async init() {
    Scene.init();
    this.bindEvents();
    this.checkSavedLocation();
  },

  bindEvents() {
    // Use my location button
    document.getElementById('use-location-btn').addEventListener('click', () => {
      this.requestGeolocation();
    });

    // City search form
    document.getElementById('city-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const city = document.getElementById('city-input').value.trim();
      if (city) this.searchCity(city);
    });

    // Change location button
    document.getElementById('change-location').addEventListener('click', () => {
      this.showLocationPrompt();
    });
  },

  checkSavedLocation() {
    try {
      const saved = localStorage.getItem('go-outside-location');
      if (saved) {
        const location = JSON.parse(saved);
        this.setLocation(location);
      }
    } catch (e) {
      // localStorage blocked, ignore
    }
  },

  async requestGeolocation() {
    const btn = document.getElementById('use-location-btn');
    const input = document.getElementById('city-input');
    btn.textContent = 'Getting location...';
    btn.disabled = true;

    // Check if geolocation is supported
    if (!navigator.geolocation) {
      btn.textContent = 'Not supported';
      input.placeholder = 'Enter city name instead';
      input.focus();
      setTimeout(() => {
        btn.textContent = 'Use My Location';
        btn.disabled = false;
      }, 2000);
      return;
    }

    try {
      const position = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: false,
          timeout: 15000,
          maximumAge: 600000
        });
      });

      const { latitude, longitude } = position.coords;

      // Get location name
      const locationInfo = await API.reverseGeocode(latitude, longitude);

      this.setLocation({
        name: locationInfo.name,
        lat: latitude,
        lon: longitude
      });

    } catch (error) {
      console.error('Geolocation error:', error);

      let message = 'Location unavailable';
      if (error.code === 1) {
        message = 'Permission denied';
      } else if (error.code === 2) {
        message = 'Position unavailable';
      } else if (error.code === 3) {
        message = 'Timed out';
      }

      btn.textContent = message;
      input.placeholder = 'Enter city name instead';
      input.focus();

      setTimeout(() => {
        btn.textContent = 'Use My Location';
        btn.disabled = false;
        input.placeholder = 'Enter city name';
      }, 3000);
    }
  },

  async searchCity(cityName) {
    const input = document.getElementById('city-input');
    const btn = input.nextElementSibling;

    btn.textContent = 'Searching...';
    btn.disabled = true;

    try {
      const results = await API.geocode(cityName);

      if (results.length === 1) {
        // Only one result, use it
        this.setLocation({
          name: results[0].displayName,
          lat: results[0].lat,
          lon: results[0].lon
        });
      } else {
        // Multiple results - for now just use first one
        // TODO: Show picker for multiple results
        this.setLocation({
          name: results[0].displayName,
          lat: results[0].lat,
          lon: results[0].lon
        });
      }

    } catch (error) {
      console.error('City search error:', error);
      input.value = '';
      input.placeholder = 'City not found, try again';
      setTimeout(() => {
        input.placeholder = 'Enter city name';
      }, 2000);
    } finally {
      btn.textContent = 'Search';
      btn.disabled = false;
    }
  },

  async setLocation(location) {
    this.currentLocation = location;

    // Save to localStorage (if available)
    try {
      localStorage.setItem('go-outside-location', JSON.stringify(location));
    } catch (e) {
      // localStorage blocked, ignore
    }

    // Update UI
    document.getElementById('location-name').textContent = location.name;

    // Hide prompt, show scene
    document.getElementById('location-prompt').classList.add('hidden');
    document.getElementById('scene').classList.remove('hidden');

    // Fetch and display data
    await this.refreshData();
  },

  async refreshData() {
    if (!this.currentLocation) return;

    try {
      // Show loading state
      document.getElementById('verdict').textContent = '...';
      document.getElementById('verdict-subtitle').textContent = 'Checking conditions';

      // Fetch all data
      const data = await API.fetchAll(
        this.currentLocation.lat,
        this.currentLocation.lon
      );

      this.currentData = data;

      // Evaluate conditions
      const weatherEval = Conditions.evaluateWeather(data.weather);
      const uvEval = Conditions.evaluateUV(data.uv);
      const airEval = Conditions.evaluateAirQuality(data.airQuality);
      const pollenEval = Conditions.evaluatePollen(data.airQuality);

      // Get overall verdict
      const verdict = Conditions.getVerdict(weatherEval, uvEval, airEval, pollenEval);

      // Update UI
      this.updateFactorUI('weather', weatherEval);
      this.updateFactorUI('uv', uvEval);
      this.updateFactorUI('air', airEval);
      this.updateFactorUI('pollen', pollenEval);
      this.updateVerdict(verdict);

      // Render scene
      Scene.render(data);

      console.log('Data loaded:', data);
      console.log('Evaluations:', { weatherEval, uvEval, airEval, pollenEval, verdict });

    } catch (error) {
      console.error('Error fetching data:', error);
      document.getElementById('verdict').textContent = 'ERROR';
      document.getElementById('verdict-subtitle').textContent = 'Could not load data';
    }
  },

  updateFactorUI(factor, evaluation) {
    const el = document.querySelector(`.factor[data-factor="${factor}"]`);
    if (!el) return;

    const status = el.querySelector('.factor-status');
    status.textContent = evaluation.label;
    status.className = `factor-status ${evaluation.status}`;
  },

  updateVerdict(verdict) {
    const verdictEl = document.getElementById('verdict');
    const subtitleEl = document.getElementById('verdict-subtitle');
    const containerEl = document.getElementById('verdict-container');

    verdictEl.textContent = verdict.verdict;
    subtitleEl.textContent = verdict.subtitle;
    containerEl.className = verdict.class;
  },

  showLocationPrompt() {
    document.getElementById('location-prompt').classList.remove('hidden');
    document.getElementById('city-input').value = '';
    document.getElementById('city-input').focus();
  }
};

// Start app when DOM is ready
document.addEventListener('DOMContentLoaded', () => App.init());
