import React, { useEffect, useState } from 'react';
import {
  QUALITY_PRESETS,
  WEATHER_MODES,
  atmosphereBridge,
  graphicsBridge,
} from '../utils/graphicsSettings';
import { isTouchOrCompactViewport, mobileControls } from '../utils/worldSimulation';

const WEATHER_ICONS = {
  clear: '☀️',
  partly_cloudy: '⛅',
  overcast: '☁️',
  rain: '🌧️',
  storm: '⛈️',
};

const WEATHER_LABELS = {
  clear: 'Clear',
  partly_cloudy: 'Cloudy',
  overcast: 'Overcast',
  rain: 'Rain',
  storm: 'Storm',
};

/**
 * PerformanceWeatherHud
 * - Real-time Clock & Weather controller (live clock, fast-forward 60x/600x, Dawn/Noon/Golden/Night, 5 weather modes)
 * - Live FPS, Frame Time (ms), Draw Calls, Triangles, and Render Resolution monitor
 * - Adaptive Graphics Preset switcher (Low / Medium / High / Ultra / Cinematic 4K) + Dynamic Resolution Scaling toggle
 */
export function PerformanceWeatherHud() {
  const [compactHud, setCompactHud] = useState(() => (
    mobileControls.touchModeEnabled !== null ? mobileControls.touchModeEnabled : isTouchOrCompactViewport()
  ));
  const [stats, setStats] = useState(() => graphicsBridge.stats);
  const [gfx, setGfx] = useState(() => ({
    presetId: graphicsBridge.presetId,
    autoDrs: graphicsBridge.autoDrs,
    drsScale: graphicsBridge.drsScale,
    targetDpr: graphicsBridge.getTargetDpr(),
    gpuRenderer: graphicsBridge.gpuRenderer,
  }));
  const [atm, setAtm] = useState(() => atmosphereBridge.getSnapshot());
  const [openDrawer, setOpenDrawer] = useState(null); // null | 'weather' | 'graphics'

  useEffect(() => {
    const syncCompact = () => {
      setCompactHud(
        mobileControls.touchModeEnabled !== null ? mobileControls.touchModeEnabled : isTouchOrCompactViewport()
      );
    };
    const u1 = mobileControls.subscribe(syncCompact);
    const u2 = graphicsBridge.subscribeStats(setStats);
    const u3 = graphicsBridge.subscribe(setGfx);
    const u4 = atmosphereBridge.subscribe(setAtm);
    window.addEventListener('resize', syncCompact);
    return () => {
      u1();
      u2();
      u3();
      u4();
      window.removeEventListener('resize', syncCompact);
    };
  }, []);

  const fpsColor = stats.fps >= 50 ? '#34d399' : stats.fps >= 30 ? '#fbbf24' : '#f87171';
  const presetLabel = QUALITY_PRESETS[gfx.presetId]?.label || 'High';
  const weatherIcon = atm.isNight && atm.resolvedWeather === 'clear'
    ? '🌙'
    : (WEATHER_ICONS[atm.resolvedWeather] || '⛅');
  const trisK = stats.triangles >= 1000 ? `${(stats.triangles / 1000).toFixed(0)}k` : String(stats.triangles);

  return (
    <div
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{
        position: 'absolute',
        ...(compactHud
          ? {
              top: 'max(50px, calc(env(safe-area-inset-top, 10px) + 42px))',
              left: 'max(12px, env(safe-area-inset-left, 12px))',
              maxWidth: 'calc(100vw - 146px)',
              alignItems: 'flex-start',
            }
          : {
              top: 20,
              right: 20,
              alignItems: 'flex-end',
            }),
        zIndex: 17,
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
        userSelect: 'none',
      }}
    >
      {/* Top Compact Status Strip: Clock/Weather + Live FPS/Draws/Quality */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px', alignItems: 'center' }}>
        <button
          type="button"
          onClick={() => setOpenDrawer((d) => (d === 'weather' ? null : 'weather'))}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            background: 'rgba(13, 18, 28, 0.86)',
            backdropFilter: 'blur(10px)',
            border: `1px solid ${openDrawer === 'weather' ? 'rgba(56,189,248,0.75)' : 'rgba(255,255,255,0.14)'}`,
            borderRadius: '10px',
            padding: compactHud ? '5px 9px' : '7px 12px',
            color: '#f8fafc',
            fontSize: compactHud ? '10px' : '11.5px',
            fontWeight: 700,
            cursor: 'pointer',
            boxShadow: '0 6px 20px rgba(0,0,0,0.42)',
          }}
        >
          <span>{weatherIcon}</span>
          <span style={{ fontFamily: 'ui-monospace, SFMono-Regular, monospace', color: '#38bdf8' }}>
            {atm.formattedTime}
          </span>
          <span style={{ color: '#cbd5e1' }}>
            {WEATHER_LABELS[atm.resolvedWeather] || 'Cloudy'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setOpenDrawer((d) => (d === 'graphics' ? null : 'graphics'))}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: compactHud ? '5px' : '8px',
            background: 'rgba(13, 18, 28, 0.86)',
            backdropFilter: 'blur(10px)',
            border: `1px solid ${openDrawer === 'graphics' ? 'rgba(56,189,248,0.75)' : 'rgba(255,255,255,0.14)'}`,
            borderRadius: '10px',
            padding: compactHud ? '5px 9px' : '7px 12px',
            color: '#e2e8f0',
            fontSize: compactHud ? '10px' : '11px',
            fontWeight: 700,
            cursor: 'pointer',
            boxShadow: '0 6px 20px rgba(0,0,0,0.42)',
          }}
        >
          <span style={{ color: fpsColor, fontFamily: 'ui-monospace, SFMono-Regular, monospace' }}>
            {stats.fps} FPS
          </span>
          {!compactHud && (
            <>
              <span style={{ color: '#94a3b8' }}>{stats.frameMs}ms</span>
              <span style={{ color: '#38bdf8' }}>{stats.drawCalls} DC</span>
              <span style={{ color: '#a78bfa' }}>{trisK} △</span>
              <span style={{ color: '#94a3b8' }}>{stats.renderWidth}×{stats.renderHeight}</span>
            </>
          )}
          <span style={{
            padding: '1px 6px',
            borderRadius: '5px',
            background: 'rgba(56, 189, 248, 0.16)',
            color: '#38bdf8',
          }}>
            {presetLabel}
          </span>
        </button>
      </div>

      {/* Expandable Real-Time Clock & Weather Control Drawer */}
      {openDrawer === 'weather' && (
        <div
          style={{
            width: 'min(320px, 90vw)',
            background: 'rgba(10, 15, 28, 0.94)',
            backdropFilter: 'blur(14px)',
            border: '1px solid rgba(56, 189, 248, 0.42)',
            borderRadius: '14px',
            padding: '12px 14px',
            color: '#f8fafc',
            boxShadow: '0 18px 48px rgba(0,0,0,0.68)',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '12px', fontWeight: 800, color: '#38bdf8' }}>
              REAL-TIME CLOCK & WEATHER
            </span>
            <button
              type="button"
              onClick={() => atmosphereBridge.syncNowToSystem()}
              style={{
                background: atm.syncToSystem ? '#0284c7' : '#1e293b',
                color: '#fff',
                border: '1px solid rgba(125,211,252,0.45)',
                borderRadius: '6px',
                padding: '3px 8px',
                fontSize: '10px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {atm.syncToSystem ? 'Live System Clock' : 'Sync Live Clock'}
            </button>
          </div>

          {/* Time of Day Slider + Quick Presets */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10.5px', color: '#94a3b8', marginBottom: '4px' }}>
              <span>Clock Time: <b style={{ color: '#f8fafc' }}>{atm.formattedTime}</b></span>
              <span>Speed: {atm.timeScale}×</span>
            </div>
            <input
              type="range"
              min={0}
              max={23.9}
              step={0.1}
              value={Number(atm.hours.toFixed(1))}
              onChange={(e) => atmosphereBridge.setHourOfDay(parseFloat(e.target.value))}
              style={{ width: '100%', accentColor: '#38bdf8', cursor: 'pointer' }}
            />
            <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', marginTop: '5px' }}>
              {[
                { label: 'Dawn', h: 6.2 },
                { label: 'Noon', h: 12.5 },
                { label: 'Golden', h: 17.6 },
                { label: 'Night', h: 21.5 },
              ].map((tPreset) => (
                <button
                  key={tPreset.label}
                  type="button"
                  onClick={() => atmosphereBridge.setHourOfDay(tPreset.h)}
                  style={{
                    background: '#1e293b',
                    color: '#e2e8f0',
                    border: '1px solid rgba(148,163,184,0.3)',
                    borderRadius: '6px',
                    padding: '4px 8px',
                    fontSize: '10px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {tPreset.label}
                </button>
              ))}
              {[1, 60, 600].map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => atmosphereBridge.setTimeScale(sc)}
                  style={{
                    background: atm.timeScale === sc ? '#0284c7' : '#0f172a',
                    color: '#fff',
                    border: '1px solid rgba(56,189,248,0.4)',
                    borderRadius: '6px',
                    padding: '4px 7px',
                    fontSize: '10px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {sc}×
                </button>
              ))}
            </div>
          </div>

          {/* Weather Selector Grid */}
          <div>
            <div style={{ fontSize: '10.5px', color: '#94a3b8', marginBottom: '5px' }}>
              Weather Condition
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px' }}>
              {WEATHER_MODES.map((wm) => {
                const active = atm.weatherMode === wm.id;
                return (
                  <button
                    key={wm.id}
                    type="button"
                    onClick={() => atmosphereBridge.setWeatherMode(wm.id)}
                    style={{
                      background: active ? '#0284c7' : '#1e293b',
                      color: active ? '#fff' : '#cbd5e1',
                      border: `1px solid ${active ? '#7dd3fc' : 'rgba(148,163,184,0.28)'}`,
                      borderRadius: '7px',
                      padding: '5px 6px',
                      fontSize: '10px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {wm.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Expandable Graphics Preset & Telemetry Monitor Drawer */}
      {openDrawer === 'graphics' && (
        <div
          style={{
            width: 'min(330px, 90vw)',
            background: 'rgba(10, 15, 28, 0.94)',
            backdropFilter: 'blur(14px)',
            border: '1px solid rgba(56, 189, 248, 0.42)',
            borderRadius: '14px',
            padding: '12px 14px',
            color: '#f8fafc',
            boxShadow: '0 18px 48px rgba(0,0,0,0.68)',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '12px', fontWeight: 800, color: '#38bdf8' }}>
              GRAPHICS & TELEMETRY
            </span>
            <button
              type="button"
              onClick={() => graphicsBridge.setAutoDrs(!gfx.autoDrs)}
              style={{
                background: gfx.autoDrs ? '#059669' : '#334155',
                color: '#fff',
                border: 'none',
                borderRadius: '6px',
                padding: '3px 8px',
                fontSize: '10px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Auto DRS: {gfx.autoDrs ? 'ON' : 'OFF'}
            </button>
          </div>

          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, 1fr)',
            gap: '6px',
            background: 'rgba(15, 23, 42, 0.85)',
            borderRadius: '9px',
            padding: '8px 10px',
            fontSize: '10.5px',
          }}>
            <div>FPS: <b style={{ color: fpsColor }}>{stats.fps}</b></div>
            <div>Frame: <b>{stats.frameMs} ms</b></div>
            <div>Draw Calls: <b style={{ color: '#38bdf8' }}>{stats.drawCalls}</b></div>
            <div>Triangles: <b style={{ color: '#a78bfa' }}>{stats.triangles.toLocaleString()}</b></div>
            <div>Buffer: <b>{stats.renderWidth}×{stats.renderHeight}</b></div>
            <div>DPR / DRS: <b>{stats.effectiveDpr} ({Math.round(gfx.drsScale * 100)}%)</b></div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
            {Object.values(QUALITY_PRESETS).map((p) => {
              const active = gfx.presetId === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => graphicsBridge.setPreset(p.id)}
                  style={{
                    flex: '1 1 30%',
                    background: active ? '#0284c7' : '#1e293b',
                    color: active ? '#fff' : '#cbd5e1',
                    border: `1px solid ${active ? '#7dd3fc' : 'rgba(148,163,184,0.28)'}`,
                    borderRadius: '7px',
                    padding: '6px 8px',
                    fontSize: '10.5px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <div style={{ fontSize: '9.5px', color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            GPU: {gfx.gpuRenderer}
          </div>
        </div>
      )}
    </div>
  );
}
