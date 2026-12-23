import * as THREE from 'three';

export const QUALITY_PRESETS = {
  low: {
    id: 'low',
    label: 'Low',
    dprScale: 0.78,
    maxDpr: 1.0,
    shadows: false,
    shadowMapSize: 512,
    shadowRange: 22,
    mirrorRes: 0,
    cloudCount: 38,
    rainCount: 0,
    anisotropy: 2,
    envRes: 64,
    interiorDist: 6.5,
  },
  medium: {
    id: 'medium',
    label: 'Medium',
    dprScale: 0.92,
    maxDpr: 1.25,
    shadows: true,
    shadowMapSize: 1024,
    shadowRange: 28,
    mirrorRes: 384,
    cloudCount: 72,
    rainCount: 360,
    anisotropy: 4,
    envRes: 128,
    interiorDist: 8.5,
  },
  high: {
    id: 'high',
    label: 'High',
    dprScale: 1.0,
    maxDpr: 1.6,
    shadows: true,
    shadowMapSize: 2048,
    shadowRange: 34,
    mirrorRes: 640,
    cloudCount: 112,
    rainCount: 680,
    anisotropy: 8,
    envRes: 256,
    interiorDist: 10.5,
  },
  ultra: {
    id: 'ultra',
    label: 'Ultra',
    dprScale: 1.0,
    maxDpr: 2.0,
    shadows: true,
    shadowMapSize: 2048,
    shadowRange: 42,
    mirrorRes: 1024,
    cloudCount: 144,
    rainCount: 950,
    anisotropy: 16,
    envRes: 256,
    interiorDist: 12.5,
  },
  cinematic: {
    id: 'cinematic',
    label: 'Cinematic (4K)',
    dprScale: 1.0,
    maxDpr: 3.0,
    shadows: true,
    shadowMapSize: 4096,
    shadowRange: 52,
    mirrorRes: 1024,
    cloudCount: 168,
    rainCount: 1200,
    anisotropy: 16,
    envRes: 512,
    interiorDist: 14.5,
  },
};

export function detectDefaultQualityPreset() {
  if (typeof window === 'undefined') return 'high';
  const isTouch = 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 8;
  const smallScreen = window.innerWidth <= 920;

  if (isTouch && smallScreen) return 'low';
  if (isTouch || cores <= 4 || mem <= 4) return 'medium';
  if (cores >= 8 && mem >= 8) return 'high';
  return 'medium';
}

export const graphicsBridge = {
  presetId: detectDefaultQualityPreset(),
  autoDrs: true,
  drsScale: 1.0,
  maxGpuAnisotropy: 8,
  gpuRenderer: 'WebGL2 Hardware',
  stats: {
    fps: 60,
    frameMs: 16.6,
    drawCalls: 0,
    triangles: 0,
    renderWidth: 1920,
    renderHeight: 1080,
    effectiveDpr: 1.0,
  },
  listeners: new Set(),
  statsListeners: new Set(),
  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  },
  subscribeStats(fn) {
    this.statsListeners.add(fn);
    return () => this.statsListeners.delete(fn);
  },
  getPreset() {
    return QUALITY_PRESETS[this.presetId] || QUALITY_PRESETS.high;
  },
  getTargetDpr() {
    if (typeof window === 'undefined') return 1;
    const p = this.getPreset();
    const nativeDpr = window.devicePixelRatio || 1;
    const raw = Math.min(nativeDpr, p.maxDpr) * p.dprScale * (this.autoDrs ? this.drsScale : 1.0);
    return Math.max(0.55, Math.min(p.maxDpr, Number(raw.toFixed(2))));
  },
  setPreset(id) {
    if (!QUALITY_PRESETS[id] || this.presetId === id) return;
    this.presetId = id;
    this.drsScale = 1.0;
    this._emit();
  },
  setAutoDrs(enabled) {
    this.autoDrs = Boolean(enabled);
    if (!this.autoDrs) this.drsScale = 1.0;
    this._emit();
  },
  setDrsScale(nextScale) {
    const clamped = Math.max(0.62, Math.min(1.0, Number(nextScale.toFixed(2))));
    if (Math.abs(clamped - this.drsScale) >= 0.04) {
      this.drsScale = clamped;
      this._emit();
    }
  },
  setGpuInfo(gl) {
    if (!gl) return;
    try {
      this.maxGpuAnisotropy = Math.min(16, gl.capabilities?.getMaxAnisotropy?.() || 8);
      const dbg = gl.getContext?.()?.getExtension?.('WEBGL_debug_renderer_info');
      if (dbg) {
        const raw = gl.getContext().getParameter(dbg.UNMASKED_RENDERER_WEBGL);
        if (raw) {
          this.gpuRenderer = String(raw).replace(/ANGLE \((.*)\)/, '$1').slice(0, 48);
        }
      }
      // Auto-tune down from high if software SwiftShader / llvmpipe detected
      if (/swiftshader|llvmpipe|software/i.test(this.gpuRenderer) && this.presetId !== 'low') {
        this.presetId = 'low';
        this._emit();
      }
    } catch (_) {}
  },
  publishStats(nextStats) {
    this.stats = { ...this.stats, ...nextStats };
    this.statsListeners.forEach((fn) => fn(this.stats));
  },
  _emit() {
    const snap = {
      presetId: this.presetId,
      autoDrs: this.autoDrs,
      drsScale: this.drsScale,
      targetDpr: this.getTargetDpr(),
      gpuRenderer: this.gpuRenderer,
    };
    this.listeners.forEach((fn) => fn(snap));
  },
};

export const WEATHER_MODES = [
  { id: 'auto', label: 'Auto (Clock)' },
  { id: 'clear', label: 'Clear Sky' },
  { id: 'partly_cloudy', label: 'Partly Cloudy' },
  { id: 'overcast', label: 'Overcast' },
  { id: 'rain', label: 'Rain Showers' },
  { id: 'storm', label: 'Thunderstorm' },
];

export const atmosphereBridge = {
  syncToSystem: true,
  timeScale: 1, // 1 = real time, 60 = 1 min/sec, 600 = 10 min/sec
  virtualMs: Date.now(),
  weatherMode: 'auto', // 'auto' | 'clear' | 'partly_cloudy' | 'overcast' | 'rain' | 'storm'
  lastTickMs: typeof performance !== 'undefined' ? performance.now() : 0,
  listeners: new Set(),
  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  },
  _emit() {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(snap));
  },
  advanceClock() {
    const nowPerf = typeof performance !== 'undefined' ? performance.now() : 0;
    const dtMs = Math.max(0, Math.min(200, nowPerf - this.lastTickMs));
    this.lastTickMs = nowPerf;
    if (this.syncToSystem) {
      this.virtualMs = Date.now();
    } else {
      this.virtualMs += dtMs * this.timeScale;
    }
    return this.virtualMs;
  },
  getCurrentHours() {
    const d = new Date(this.virtualMs);
    return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
  },
  getFormattedTime() {
    const d = new Date(this.virtualMs);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  },
  setWeatherMode(mode) {
    this.weatherMode = mode;
    this._emit();
  },
  setTimeScale(scale) {
    this.timeScale = scale;
    this.syncToSystem = scale === 1;
    if (this.syncToSystem) this.virtualMs = Date.now();
    this._emit();
  },
  setHourOfDay(hourFloat) {
    const base = new Date(this.virtualMs);
    const hrs = Math.floor(hourFloat) % 24;
    const mins = Math.floor((hourFloat - Math.floor(hourFloat)) * 60);
    base.setHours(hrs, mins, 0, 0);
    this.syncToSystem = false;
    this.virtualMs = base.getTime();
    this._emit();
  },
  syncNowToSystem() {
    this.syncToSystem = true;
    this.timeScale = 1;
    this.virtualMs = Date.now();
    this._emit();
  },
  getResolvedWeather(hours) {
    if (this.weatherMode !== 'auto') return this.weatherMode;
    // Organic real-time clock weather cycle across the 24-hour day:
    // Early morning mist/partly cloudy -> Crisp bright late morning -> Afternoon cumulus
    // -> Late afternoon showers (15:30-17:00) -> Golden evening clear -> Late night gentle clouds/rain window
    if (hours >= 5.5 && hours < 8.5) return 'partly_cloudy';
    if (hours >= 8.5 && hours < 13.5) return 'clear';
    if (hours >= 13.5 && hours < 15.5) return 'partly_cloudy';
    if (hours >= 15.5 && hours < 16.75) return 'rain';
    if (hours >= 16.75 && hours < 20.5) return 'partly_cloudy';
    if (hours >= 20.5 && hours < 22.5) return 'clear';
    if (hours >= 22.5 && hours < 23.5) return 'overcast';
    return 'partly_cloudy';
  },
  getSnapshot() {
    const hours = this.getCurrentHours();
    const resolvedWeather = this.getResolvedWeather(hours);
    return {
      hours,
      formattedTime: this.getFormattedTime(),
      syncToSystem: this.syncToSystem,
      timeScale: this.timeScale,
      weatherMode: this.weatherMode,
      resolvedWeather,
      ...computeAtmosphereSnapshot(hours, resolvedWeather),
    };
  },
};

const _cTmp1 = new THREE.Color();
const _cTmp2 = new THREE.Color();

function mixHex(hexA, hexB, t) {
  _cTmp1.set(hexA);
  _cTmp2.set(hexB);
  return `#${_cTmp1.lerp(_cTmp2, Math.max(0, Math.min(1, t))).getHexString()}`;
}

/**
 * Computes physically grounded sky colors, sun/moon arc, fog, cloud opacity, rain intensity, and outdoor lighting
 * directly from real-time hour (0..24) + resolved weather.
 */
export function computeAtmosphereSnapshot(hours, weather = 'partly_cloudy') {
  // Sun elevation angle across 06:00 sunrise -> 12:30 solar noon -> 18:30 sunset
  const solarPhase = ((hours - 6.0) / 12.5) * Math.PI;
  const sunElevRad = Math.sin(solarPhase) * 1.16; // -1.16..+1.16 rad (~ +/-66 deg)
  const sunElev = Math.sin(sunElevRad);
  const sunAzim = -0.75 + ((hours - 6.0) / 12.5) * 1.75;

  const dayFactor = THREE.MathUtils.smoothstep(sunElev, -0.14, 0.24); // 0 night, 1 day
  const twilightFactor = Math.exp(-(((sunElev - 0.03) / 0.16) ** 2)); // Warm golden hour peak

  const weatherMap = {
    clear: { cloudCov: 0.28, overcast: 0.0, rain: 0.0, storm: 0.0, wet: 0.0 },
    partly_cloudy: { cloudCov: 0.62, overcast: 0.18, rain: 0.0, storm: 0.0, wet: 0.0 },
    overcast: { cloudCov: 0.94, overcast: 0.68, rain: 0.0, storm: 0.0, wet: 0.25 },
    rain: { cloudCov: 0.98, overcast: 0.82, rain: 0.72, storm: 0.0, wet: 0.88 },
    storm: { cloudCov: 1.0, overcast: 0.94, rain: 1.0, storm: 1.0, wet: 1.0 },
  };
  const wm = weatherMap[weather] || weatherMap.partly_cloudy;

  // Base sky colors blended from Night -> Twilight -> Day -> Weather Overcast
  let skyZenith = mixHex('#070d1e', '#1e6fd9', dayFactor);
  skyZenith = mixHex(skyZenith, '#2a3759', twilightFactor * 0.45);
  skyZenith = mixHex(skyZenith, dayFactor > 0.3 ? '#627182' : '#0b101d', wm.overcast * 0.78);

  let skyHorizon = mixHex('#101a32', '#9cd0f5', dayFactor);
  skyHorizon = mixHex(skyHorizon, '#f59e56', twilightFactor * 0.72);
  skyHorizon = mixHex(skyHorizon, dayFactor > 0.3 ? '#8c9aa8' : '#161f2e', wm.overcast * 0.82);

  let fogColor = mixHex('#0d162a', '#9fc9eb', dayFactor);
  fogColor = mixHex(fogColor, '#df9c76', twilightFactor * 0.55);
  fogColor = mixHex(fogColor, dayFactor > 0.3 ? '#8795a4' : '#131b29', wm.overcast * 0.85);

  const fogNear = THREE.MathUtils.lerp(110, 42, wm.overcast * 0.65 + wm.rain * 0.35);
  const fogFar = THREE.MathUtils.lerp(275, 138, wm.overcast * 0.6 + wm.rain * 0.4);

  // Sun / Moon directional light vector
  const isNight = dayFactor < 0.12;
  const activeElev = isNight ? Math.max(0.28, -sunElev * 0.85) : Math.max(0.14, sunElev);
  const horiz = Math.cos(Math.asin(Math.min(0.95, activeElev)));
  const sunDir = [
    Math.cos(sunAzim) * horiz * 90,
    Math.max(14, activeElev * 95),
    Math.sin(sunAzim) * horiz * 90,
  ];

  let sunColor = mixHex('#8ab4f8', '#fff8ec', dayFactor);
  sunColor = mixHex(sunColor, '#ffad69', twilightFactor * 0.78);
  sunColor = mixHex(sunColor, '#cbd5e1', wm.overcast * 0.65);

  const rawSunIntensity = isNight
    ? 0.48
    : THREE.MathUtils.lerp(0.65, 2.35, dayFactor) * (1 - wm.overcast * 0.68);
  const ambientIntensity = THREE.MathUtils.lerp(0.32, 0.58, dayFactor) * (1 - wm.overcast * 0.22);
  const hemiIntensity = THREE.MathUtils.lerp(0.34, 0.72, dayFactor) * (1 - wm.overcast * 0.28);

  let cloudColor = mixHex('#27354d', '#ffffff', dayFactor);
  cloudColor = mixHex(cloudColor, '#ffd5b4', twilightFactor * 0.62);
  cloudColor = mixHex(cloudColor, dayFactor > 0.3 ? '#6c7785' : '#1a2333', wm.overcast * 0.72);

  return {
    dayFactor,
    twilightFactor,
    isNight,
    sunElev,
    sunDir,
    skyZenith,
    skyHorizon,
    fogColor,
    fogNear,
    fogFar,
    sunColor,
    sunIntensity: rawSunIntensity,
    ambientIntensity,
    hemiIntensity,
    hemiSkyColor: skyHorizon,
    hemiGroundColor: mixHex('#1d281a', '#5c6c46', dayFactor),
    cloudCoverage: wm.cloudCov,
    cloudColor,
    rainIntensity: wm.rain,
    stormIntensity: wm.storm,
    wetness: wm.wet,
    nightLightsOn: dayFactor < 0.35 || wm.overcast > 0.75,
  };
}
