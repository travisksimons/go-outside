/**
 * API module for fetching weather, air quality, UV, and pollen data
 * Uses Open-Meteo (weather, air quality, pollen) and CurrentUVIndex (UV)
 */

const API = {
  // Fetch all environmental data for a location
  async fetchAll(lat, lon) {
    const [weather, airQuality, uv] = await Promise.all([
      this.fetchWeather(lat, lon),
      this.fetchAirQuality(lat, lon),
      this.fetchUV(lat, lon)
    ]);

    return {
      weather,
      airQuality,
      uv,
      timestamp: new Date(),
      location: { lat, lon }
    };
  },

  // Open-Meteo Weather API
  async fetchWeather(lat, lon) {
    const params = new URLSearchParams({
      latitude: lat,
      longitude: lon,
      current: [
        'temperature_2m',
        'relative_humidity_2m',
        'apparent_temperature',
        'precipitation',
        'weather_code',
        'cloud_cover',
        'wind_speed_10m',
        'wind_gusts_10m'
      ].join(','),
      hourly: 'temperature_2m,precipitation_probability,weather_code',
      daily: 'sunrise,sunset,weather_code,temperature_2m_max,temperature_2m_min',
      temperature_unit: 'fahrenheit',
      wind_speed_unit: 'mph',
      precipitation_unit: 'inch',
      timezone: 'auto',
      forecast_days: 1
    });

    const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
    if (!response.ok) throw new Error('Weather API failed');

    const data = await response.json();

    return {
      temperature: data.current.temperature_2m,
      feelsLike: data.current.apparent_temperature,
      humidity: data.current.relative_humidity_2m,
      precipitation: data.current.precipitation,
      weatherCode: data.current.weather_code,
      cloudCover: data.current.cloud_cover,
      windSpeed: data.current.wind_speed_10m,
      windGusts: data.current.wind_gusts_10m,
      sunrise: data.daily.sunrise[0],
      sunset: data.daily.sunset[0],
      timezone: data.timezone
    };
  },

  // Open-Meteo Air Quality API (includes pollen)
  async fetchAirQuality(lat, lon) {
    const params = new URLSearchParams({
      latitude: lat,
      longitude: lon,
      current: [
        'us_aqi',
        'pm2_5',
        'pm10',
        'ozone',
        'nitrogen_dioxide',
        'alder_pollen',
        'birch_pollen',
        'grass_pollen',
        'mugwort_pollen',
        'olive_pollen',
        'ragweed_pollen'
      ].join(','),
      timezone: 'auto'
    });

    const response = await fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?${params}`);
    if (!response.ok) throw new Error('Air Quality API failed');

    const data = await response.json();
    const current = data.current;

    // Calculate overall pollen level (sum of all pollen types, then categorize)
    const pollenTypes = [
      current.alder_pollen,
      current.birch_pollen,
      current.grass_pollen,
      current.mugwort_pollen,
      current.olive_pollen,
      current.ragweed_pollen
    ].filter(v => v != null);

    const maxPollen = Math.max(...pollenTypes, 0);

    return {
      aqi: current.us_aqi,
      pm25: current.pm2_5,
      pm10: current.pm10,
      ozone: current.ozone,
      no2: current.nitrogen_dioxide,
      pollen: {
        alder: current.alder_pollen,
        birch: current.birch_pollen,
        grass: current.grass_pollen,
        mugwort: current.mugwort_pollen,
        olive: current.olive_pollen,
        ragweed: current.ragweed_pollen,
        max: maxPollen
      }
    };
  },

  // CurrentUVIndex API
  async fetchUV(lat, lon) {
    const response = await fetch(
      `https://currentuvindex.com/api/v1/uvi?latitude=${lat}&longitude=${lon}`
    );
    if (!response.ok) throw new Error('UV API failed');

    const data = await response.json();

    return {
      current: data.now.uvi,
      max: data.forecast ? Math.max(...data.forecast.map(f => f.uvi)) : data.now.uvi,
      forecast: data.forecast || []
    };
  },

  // Geocoding - convert city name to coordinates
  async geocode(cityName) {
    const params = new URLSearchParams({
      name: cityName,
      count: 5,
      language: 'en',
      format: 'json'
    });

    const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${params}`);
    if (!response.ok) throw new Error('Geocoding failed');

    const data = await response.json();

    if (!data.results || data.results.length === 0) {
      throw new Error('City not found');
    }

    return data.results.map(r => ({
      name: r.name,
      region: r.admin1 || '',
      country: r.country,
      lat: r.latitude,
      lon: r.longitude,
      displayName: [r.name, r.admin1, r.country].filter(Boolean).join(', ')
    }));
  },

  // Reverse geocoding - convert coordinates to city name
  async reverseGeocode(lat, lon) {
    // Open-Meteo doesn't have reverse geocoding, so we'll use a simple approach
    // by fetching weather data which includes timezone, then format a display name
    const params = new URLSearchParams({
      latitude: lat,
      longitude: lon,
      current: 'temperature_2m',
      timezone: 'auto'
    });

    const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
    if (!response.ok) throw new Error('Reverse geocoding failed');

    const data = await response.json();

    // Extract city from timezone (e.g., "America/Chicago" -> "Chicago")
    const timezoneParts = data.timezone.split('/');
    const cityFromTz = timezoneParts[timezoneParts.length - 1].replace(/_/g, ' ');

    return {
      name: cityFromTz,
      lat: data.latitude,
      lon: data.longitude,
      timezone: data.timezone
    };
  }
};

// Condition evaluators - determine if conditions are good/caution/bad
const Conditions = {
  // Weather assessment based on WMO weather codes
  evaluateWeather(data) {
    const code = data.weatherCode;
    const temp = data.temperature;

    // WMO Weather codes:
    // 0: Clear, 1-3: Partly cloudy, 45-48: Fog, 51-57: Drizzle
    // 61-67: Rain, 71-77: Snow, 80-82: Rain showers, 85-86: Snow showers
    // 95-99: Thunderstorm

    // Bad conditions
    if (code >= 95) return { status: 'bad', label: 'Storms' };
    if (code >= 71 && code <= 77) return { status: 'bad', label: 'Snow' };
    if (code >= 63 && code <= 67) return { status: 'bad', label: 'Heavy Rain' };
    if (temp > 100 || temp < 32) return { status: 'bad', label: temp > 100 ? 'Too Hot' : 'Too Cold' };

    // Caution conditions
    if (code >= 51 && code <= 57) return { status: 'caution', label: 'Drizzle' };
    if (code >= 61 && code <= 62) return { status: 'caution', label: 'Light Rain' };
    if (code >= 80 && code <= 82) return { status: 'caution', label: 'Showers' };
    if (code >= 45 && code <= 48) return { status: 'caution', label: 'Foggy' };
    if (temp > 90 || temp < 45) return { status: 'caution', label: temp > 90 ? 'Hot' : 'Cold' };
    if (data.windSpeed > 25) return { status: 'caution', label: 'Windy' };

    // Good conditions
    if (code === 0) return { status: 'good', label: 'Clear' };
    if (code <= 3) return { status: 'good', label: 'Nice' };

    return { status: 'good', label: 'Good' };
  },

  // UV Index assessment (EPA scale)
  evaluateUV(data) {
    const uvi = data.current;

    if (uvi >= 11) return { status: 'bad', label: 'Extreme', value: uvi };
    if (uvi >= 8) return { status: 'bad', label: 'Very High', value: uvi };
    if (uvi >= 6) return { status: 'caution', label: 'High', value: uvi };
    if (uvi >= 3) return { status: 'caution', label: 'Moderate', value: uvi };
    return { status: 'good', label: 'Low', value: uvi };
  },

  // Air Quality assessment (US AQI scale)
  evaluateAirQuality(data) {
    const aqi = data.aqi;

    if (aqi > 200) return { status: 'bad', label: 'Hazardous', value: aqi };
    if (aqi > 150) return { status: 'bad', label: 'Unhealthy', value: aqi };
    if (aqi > 100) return { status: 'caution', label: 'Sensitive', value: aqi };
    if (aqi > 50) return { status: 'caution', label: 'Moderate', value: aqi };
    return { status: 'good', label: 'Good', value: aqi };
  },

  // Pollen assessment
  evaluatePollen(data) {
    const max = data.pollen.max;

    // Pollen grains per cubic meter thresholds vary by type, using general scale
    if (max > 100) return { status: 'bad', label: 'Very High', value: max };
    if (max > 50) return { status: 'caution', label: 'High', value: max };
    if (max > 20) return { status: 'caution', label: 'Moderate', value: max };
    return { status: 'good', label: 'Low', value: max };
  },

  // Overall verdict
  getVerdict(weather, uv, airQuality, pollen) {
    const statuses = [weather.status, uv.status, airQuality.status, pollen.status];

    const badCount = statuses.filter(s => s === 'bad').length;
    const cautionCount = statuses.filter(s => s === 'caution').length;

    if (badCount >= 2) {
      return { verdict: 'NO', subtitle: 'Stay inside today', class: 'verdict-no' };
    }
    if (badCount === 1 || cautionCount >= 2) {
      return { verdict: 'MAYBE', subtitle: 'Check the details below', class: 'verdict-maybe' };
    }
    if (cautionCount === 1) {
      return { verdict: 'YES', subtitle: 'Pretty good out there', class: 'verdict-yes' };
    }
    return { verdict: 'YES', subtitle: 'Great day to be outside!', class: 'verdict-yes' };
  }
};

export { API, Conditions };
