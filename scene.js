/**
 * Scene module - handles all visual rendering of the nature scene
 */

const Scene = {
  elements: {},

  init() {
    this.elements = {
      scene: document.getElementById('scene'),
      sky: document.getElementById('sky'),
      sun: document.getElementById('sun'),
      moon: document.getElementById('moon'),
      clouds: document.getElementById('clouds'),
      rain: document.getElementById('rain'),
      haze: document.getElementById('haze'),
      pollen: document.getElementById('pollen-particles'),
      uvGlare: document.getElementById('uv-glare'),
      hillsBack: document.getElementById('hills-back'),
      hillsFront: document.getElementById('hills-front'),
      trees: document.getElementById('trees')
    };
  },

  // Get current time of day phase (0-1 where 0=midnight, 0.5=noon)
  getTimePhase(sunrise, sunset) {
    const now = new Date();
    const sunriseTime = new Date(sunrise);
    const sunsetTime = new Date(sunset);

    const dayStart = sunriseTime.getTime();
    const dayEnd = sunsetTime.getTime();
    const nowTime = now.getTime();

    // Before sunrise
    if (nowTime < dayStart) {
      const midnight = new Date(now);
      midnight.setHours(0, 0, 0, 0);
      const progress = (nowTime - midnight.getTime()) / (dayStart - midnight.getTime());
      return progress * 0.25; // 0 to 0.25 (night to dawn)
    }

    // Daytime
    if (nowTime >= dayStart && nowTime <= dayEnd) {
      const progress = (nowTime - dayStart) / (dayEnd - dayStart);
      return 0.25 + progress * 0.5; // 0.25 to 0.75 (dawn to dusk)
    }

    // After sunset
    const midnight = new Date(now);
    midnight.setHours(23, 59, 59, 999);
    const progress = (nowTime - dayEnd) / (midnight.getTime() - dayEnd);
    return 0.75 + progress * 0.25; // 0.75 to 1 (dusk to night)
  },

  // Get current season (0=winter, 1=spring, 2=summer, 3=fall)
  getSeason() {
    const month = new Date().getMonth();
    if (month >= 2 && month <= 4) return 'spring';
    if (month >= 5 && month <= 7) return 'summer';
    if (month >= 8 && month <= 10) return 'fall';
    return 'winter';
  },

  // Update sky colors based on time of day
  updateSky(timePhase) {
    const sky = this.elements.sky;

    // Color stops for different times of day
    const colors = {
      night: { top: '#0a0a1a', bottom: '#1a1a2e' },
      dawn: { top: '#2d1b4e', bottom: '#f4a460' },
      morning: { top: '#87ceeb', bottom: '#e0f6ff' },
      noon: { top: '#4a90d9', bottom: '#87ceeb' },
      afternoon: { top: '#5a9fd4', bottom: '#a7d3f3' },
      dusk: { top: '#614385', bottom: '#f4a460' },
      evening: { top: '#2c3e50', bottom: '#fd746c' }
    };

    let top, bottom;

    if (timePhase < 0.2) {
      // Night to dawn
      const t = timePhase / 0.2;
      top = this.lerpColor(colors.night.top, colors.dawn.top, t);
      bottom = this.lerpColor(colors.night.bottom, colors.dawn.bottom, t);
    } else if (timePhase < 0.35) {
      // Dawn to morning
      const t = (timePhase - 0.2) / 0.15;
      top = this.lerpColor(colors.dawn.top, colors.morning.top, t);
      bottom = this.lerpColor(colors.dawn.bottom, colors.morning.bottom, t);
    } else if (timePhase < 0.5) {
      // Morning to noon
      const t = (timePhase - 0.35) / 0.15;
      top = this.lerpColor(colors.morning.top, colors.noon.top, t);
      bottom = this.lerpColor(colors.morning.bottom, colors.noon.bottom, t);
    } else if (timePhase < 0.65) {
      // Noon to afternoon
      const t = (timePhase - 0.5) / 0.15;
      top = this.lerpColor(colors.noon.top, colors.afternoon.top, t);
      bottom = this.lerpColor(colors.noon.bottom, colors.afternoon.bottom, t);
    } else if (timePhase < 0.8) {
      // Afternoon to dusk
      const t = (timePhase - 0.65) / 0.15;
      top = this.lerpColor(colors.afternoon.top, colors.dusk.top, t);
      bottom = this.lerpColor(colors.afternoon.bottom, colors.dusk.bottom, t);
    } else if (timePhase < 0.9) {
      // Dusk to evening
      const t = (timePhase - 0.8) / 0.1;
      top = this.lerpColor(colors.dusk.top, colors.evening.top, t);
      bottom = this.lerpColor(colors.dusk.bottom, colors.evening.bottom, t);
    } else {
      // Evening to night
      const t = (timePhase - 0.9) / 0.1;
      top = this.lerpColor(colors.evening.top, colors.night.top, t);
      bottom = this.lerpColor(colors.evening.bottom, colors.night.bottom, t);
    }

    sky.style.background = `linear-gradient(to bottom, ${top}, ${bottom})`;
  },

  // Update sun/moon position
  updateCelestialBodies(timePhase) {
    const sun = this.elements.sun;
    const moon = this.elements.moon;

    // Sun is visible roughly from timePhase 0.25 to 0.75
    const isDaytime = timePhase > 0.2 && timePhase < 0.8;

    if (isDaytime) {
      sun.style.opacity = '1';
      moon.style.opacity = '0';

      // Arc across sky - normalize day portion to 0-1
      const dayProgress = (timePhase - 0.2) / 0.6;
      const angle = dayProgress * Math.PI; // 0 to PI
      const x = 10 + dayProgress * 80; // 10% to 90% of screen width
      const y = 60 - Math.sin(angle) * 50; // Arc from 60% to 10% to 60%

      sun.style.left = `${x}%`;
      sun.style.top = `${y}%`;
    } else {
      sun.style.opacity = '0';
      moon.style.opacity = '1';

      // Moon arc during night
      let nightProgress;
      if (timePhase >= 0.8) {
        nightProgress = (timePhase - 0.8) / 0.4; // 0.8 to 1.0 -> 0 to 0.5
      } else {
        nightProgress = 0.5 + timePhase / 0.4; // 0 to 0.2 -> 0.5 to 1.0
      }

      const angle = nightProgress * Math.PI;
      const x = 10 + nightProgress * 80;
      const y = 60 - Math.sin(angle) * 45;

      moon.style.left = `${x}%`;
      moon.style.top = `${y}%`;
    }
  },

  // Update landscape colors based on season
  updateSeason(season) {
    const trees = this.elements.trees;
    const hillsFront = this.elements.hillsFront;
    const hillsBack = this.elements.hillsBack;

    const seasonColors = {
      spring: { trees: '#6db36d', hillsFront: '#7cb87c', hillsBack: '#5a9a5a' },
      summer: { trees: '#4a8c4a', hillsFront: '#5c9c5c', hillsBack: '#3d7d3d' },
      fall: { trees: '#c97c3a', hillsFront: '#a8884a', hillsBack: '#7d6935' },
      winter: { trees: '#6b7b8b', hillsFront: '#8b9bab', hillsBack: '#5b6b7b' }
    };

    const colors = seasonColors[season];
    trees.style.setProperty('--tree-color', colors.trees);
    hillsFront.style.setProperty('--hill-color', colors.hillsFront);
    hillsBack.style.setProperty('--hill-color', colors.hillsBack);
  },

  // Update cloud cover
  updateClouds(cloudCover, weatherCode) {
    const clouds = this.elements.clouds;

    // Determine cloud density and type based on weather code and cloud cover
    let cloudCount = Math.floor(cloudCover / 20); // 0-5 clouds
    let cloudClass = 'light';

    if (weatherCode >= 61 || cloudCover > 80) {
      cloudClass = 'dark';
    } else if (weatherCode >= 45 || cloudCover > 50) {
      cloudClass = 'medium';
    }

    // Generate cloud elements
    clouds.innerHTML = '';
    clouds.className = `clouds ${cloudClass}`;

    for (let i = 0; i < cloudCount; i++) {
      const cloud = document.createElement('div');
      cloud.className = 'cloud';
      cloud.style.left = `${10 + Math.random() * 80}%`;
      cloud.style.top = `${5 + Math.random() * 25}%`;
      cloud.style.animationDelay = `${Math.random() * 20}s`;
      cloud.style.transform = `scale(${0.5 + Math.random() * 0.8})`;
      clouds.appendChild(cloud);
    }
  },

  // Update rain effect
  updateRain(weatherCode, precipitation) {
    const rain = this.elements.rain;

    // Weather codes for rain: 51-57 drizzle, 61-67 rain, 80-82 showers
    const isRaining = (weatherCode >= 51 && weatherCode <= 67) || (weatherCode >= 80 && weatherCode <= 82);

    if (!isRaining) {
      rain.innerHTML = '';
      rain.className = 'rain';
      return;
    }

    let intensity = 'light';
    if (weatherCode >= 63 || precipitation > 0.2) intensity = 'heavy';
    else if (weatherCode >= 61 || precipitation > 0.1) intensity = 'medium';

    rain.className = `rain ${intensity}`;

    // Generate rain drops
    const dropCount = intensity === 'heavy' ? 100 : intensity === 'medium' ? 50 : 25;
    rain.innerHTML = '';

    for (let i = 0; i < dropCount; i++) {
      const drop = document.createElement('div');
      drop.className = 'raindrop';
      drop.style.left = `${Math.random() * 100}%`;
      drop.style.animationDelay = `${Math.random() * 2}s`;
      drop.style.animationDuration = `${0.5 + Math.random() * 0.5}s`;
      rain.appendChild(drop);
    }
  },

  // Update air quality haze
  updateHaze(aqi) {
    const haze = this.elements.haze;

    // AQI scale: 0-50 good, 51-100 moderate, 101-150 sensitive, 151-200 unhealthy, 201+ very unhealthy
    let opacity = 0;

    if (aqi > 200) opacity = 0.5;
    else if (aqi > 150) opacity = 0.35;
    else if (aqi > 100) opacity = 0.2;
    else if (aqi > 50) opacity = 0.1;

    haze.style.opacity = opacity;
    haze.style.backgroundColor = aqi > 150 ? 'rgba(139, 90, 43, 0.8)' : 'rgba(150, 150, 150, 0.8)';
  },

  // Update UV glare effect
  updateUVGlare(uvIndex, timePhase) {
    const glare = this.elements.uvGlare;

    // Only show during daytime
    const isDaytime = timePhase > 0.25 && timePhase < 0.75;

    if (!isDaytime || uvIndex < 3) {
      glare.style.opacity = '0';
      return;
    }

    // Intensity based on UV index
    let opacity = 0;
    if (uvIndex >= 11) opacity = 0.4;
    else if (uvIndex >= 8) opacity = 0.3;
    else if (uvIndex >= 6) opacity = 0.2;
    else if (uvIndex >= 3) opacity = 0.1;

    glare.style.opacity = opacity;
  },

  // Update pollen particles
  updatePollen(pollenMax) {
    const pollen = this.elements.pollen;

    if (pollenMax < 20) {
      pollen.innerHTML = '';
      return;
    }

    let particleCount = 0;
    if (pollenMax > 100) particleCount = 60;
    else if (pollenMax > 50) particleCount = 35;
    else particleCount = 15;

    pollen.innerHTML = '';

    for (let i = 0; i < particleCount; i++) {
      const particle = document.createElement('div');
      particle.className = 'pollen-particle';
      particle.style.left = `${Math.random() * 100}%`;
      particle.style.top = `${Math.random() * 100}%`;
      particle.style.animationDelay = `${Math.random() * 10}s`;
      particle.style.animationDuration = `${8 + Math.random() * 12}s`;
      pollen.appendChild(particle);
    }
  },

  // Main render function
  render(data) {
    const { weather, airQuality, uv } = data;

    // Calculate time of day
    const timePhase = this.getTimePhase(weather.sunrise, weather.sunset);
    const season = this.getSeason();

    // Update all visual elements
    this.updateSky(timePhase);
    this.updateCelestialBodies(timePhase);
    this.updateSeason(season);
    this.updateClouds(weather.cloudCover, weather.weatherCode);
    this.updateRain(weather.weatherCode, weather.precipitation);
    this.updateHaze(airQuality.aqi);
    this.updateUVGlare(uv.current, timePhase);
    this.updatePollen(airQuality.pollen.max);
  },

  // Color interpolation helper
  lerpColor(color1, color2, t) {
    const c1 = this.hexToRgb(color1);
    const c2 = this.hexToRgb(color2);

    const r = Math.round(c1.r + (c2.r - c1.r) * t);
    const g = Math.round(c1.g + (c2.g - c1.g) * t);
    const b = Math.round(c1.b + (c2.b - c1.b) * t);

    return `rgb(${r}, ${g}, ${b})`;
  },

  hexToRgb(hex) {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
      r: parseInt(result[1], 16),
      g: parseInt(result[2], 16),
      b: parseInt(result[3], 16)
    } : { r: 0, g: 0, b: 0 };
  }
};

export { Scene };
