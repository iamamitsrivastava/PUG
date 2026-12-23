import React, { Component, Suspense, lazy, useEffect, useState } from 'react';
import { HostelMiniMap } from './components/HostelMiniMap';
import { ElevatorPanelModal } from './components/ElevatorPanelModal';
import { VendingMachineModal } from './components/VendingMachineModal';
import { MobileControls } from './components/MobileControls';
import { PerformanceWeatherHud } from './components/PerformanceWeatherHud';
import { isTouchOrCompactViewport, mobileControls } from './utils/worldSimulation';

const HostelExperience = lazy(() =>
  import('./components/HostelExperience').then((m) => ({ default: m.HostelExperience }))
);

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    console.error('App ErrorBoundary caught:', error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          position: 'absolute',
          top: 0, left: 0, width: '100vw', height: '100vh',
          background: '#0f172a', color: '#f87171', padding: '40px',
          fontFamily: 'monospace', zIndex: 9999, overflow: 'auto'
        }}>
          <h2>Game Rendering Error</h2>
          <pre style={{ background: '#1e293b', padding: '20px', borderRadius: '8px', color: '#fca5a5' }}>
            {this.state.error?.toString() || 'Unknown error'}
            {'\n\n'}
            {this.state.error?.stack}
          </pre>
          <button 
            style={{ padding: '10px 20px', background: '#38bdf8', color: '#000', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', marginTop: '20px' }}
            onClick={() => window.location.reload()}
          >
            Reload Game
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [currentFloor, setCurrentFloor] = useState(1);
  const [compactHud, setCompactHud] = useState(() => (
    mobileControls.touchModeEnabled !== null ? mobileControls.touchModeEnabled : isTouchOrCompactViewport()
  ));

  useEffect(() => {
    const syncCompact = () => {
      setCompactHud(
        mobileControls.touchModeEnabled !== null ? mobileControls.touchModeEnabled : isTouchOrCompactViewport()
      );
    };
    const unsub = mobileControls.subscribe(syncCompact);
    window.addEventListener('resize', syncCompact);
    return () => {
      unsub();
      window.removeEventListener('resize', syncCompact);
    };
  }, []);

  return (
    <div style={{ width: '100vw', height: '100vh', position: 'relative', overflow: 'hidden' }}>
      {/* Lazy-Loaded 3D WebGL Canvas wrapped in ErrorBoundary & Suspense */}
      <ErrorBoundary>
        <Suspense
          fallback={(
            <div style={{
              width: '100%', height: '100%', background: '#0f172a',
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
              color: '#cbd5e1', fontFamily: 'system-ui, sans-serif', gap: '10px',
            }}>
              <div style={{ color: '#38bdf8', fontSize: '15px', fontWeight: '700', letterSpacing: '0.6px' }}>
                STREAMING AZAD HOSTEL GROUND FLOOR...
              </div>
              <div style={{ fontSize: '12px', opacity: 0.7 }}>
                Upper floors and rooms load lazily as you explore
              </div>
            </div>
          )}
        >
          <HostelExperience onFloorChange={setCurrentFloor} />
        </Suspense>
      </ErrorBoundary>

      {/* Bottom-Left Location-Adaptive Minimap */}
      <HostelMiniMap />

      {/* Clean Top Status Pill */}
      <div style={{
        position: 'absolute',
        top: compactHud ? 'max(12px, env(safe-area-inset-top, 12px))' : 20,
        left: compactHud ? 'max(12px, env(safe-area-inset-left, 12px))' : 24,
        maxWidth: compactHud ? 'calc(100vw - 146px)' : 'none',
        zIndex: 10,
        pointerEvents: 'none',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: compactHud ? '6px' : '10px',
        background: 'rgba(20, 24, 30, 0.85)',
        backdropFilter: 'blur(10px)',
        padding: compactHud ? '6px 10px' : '8px 16px',
        borderRadius: '12px',
        border: '1px solid rgba(255, 255, 255, 0.12)',
        boxShadow: '0 8px 32px rgba(0,0,0,0.4)'
      }}>
        <div style={{
          width: '9px',
          height: '9px',
          borderRadius: '50%',
          backgroundColor: '#3ebfd6',
          boxShadow: '0 0 10px #3ebfd6',
          flexShrink: 0,
        }} />
        <span style={{ color: '#fff', fontSize: compactHud ? '11px' : '14px', fontWeight: '700', letterSpacing: '0.4px' }}>
          HOSTEL DORMITORY
        </span>
        {!compactHud && (
          <span style={{ color: '#3ebfd6', fontSize: '11px', fontWeight: '600', padding: '2px 8px', background: 'rgba(62,191,214,0.15)', borderRadius: '6px' }}>
            ROOM 112 & 114
          </span>
        )}
        <span style={{ color: '#fbbf24', fontSize: compactHud ? '10px' : '11px', fontWeight: '700', padding: '2px 7px', background: 'rgba(251,191,36,0.15)', borderRadius: '6px', letterSpacing: '0.4px' }}>
          {currentFloor === 0 ? 'GROUND (0 / 7)' : `FLOOR ${currentFloor} / 7`}
        </span>
      </div>

      {/* Interactive 8-Floor Elevator Keypad ([0/G, 1..7] inside Lift Cabin) */}
      <ElevatorPanelModal />

      {/* Interactive Crazzy Vending Machine Display Screen ([F] near machine) */}
      <VendingMachineModal />

      {/* Full Mobile & Tablet Touch Controls (Joystick + Touch Look + Action Buttons) */}
      <MobileControls />

      {/* Real-Time Clock, Weather, Live FPS/Draw-Call Telemetry & Adaptive Quality Presets */}
      <PerformanceWeatherHud />

      {/* Minimal Crosshair in Center */}
      <div style={{
        position: 'absolute',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        width: '5px',
        height: '5px',
        borderRadius: '50%',
        background: 'rgba(255,255,255,0.4)',
        pointerEvents: 'none'
      }} />

      {/* Clean Bottom Controls Bar (Desktop only; Mobile uses MobileControls touch joystick & buttons) */}
      {!compactHud && (
        <div style={{
          position: 'absolute',
          bottom: 18,
          right: 20,
          zIndex: 10,
          pointerEvents: 'none',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'flex-end',
          gap: '10px',
          background: 'rgba(15, 23, 42, 0.78)',
          backdropFilter: 'blur(8px)',
          padding: '6px 14px',
          borderRadius: '10px',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          color: '#cbd5e1',
          fontSize: '11px',
          fontWeight: '600',
        }}>
          <span><b style={{ color: '#38bdf8' }}>Drag / Click</b> Look Up & Orbit</span>
          <span><b style={{ color: '#38bdf8' }}>Scroll</b> Zoom</span>
          <span><b style={{ color: '#38bdf8' }}>WASD</b> Move</span>
          <span><b style={{ color: '#38bdf8' }}>Shift</b> Sprint</span>
          <span><b style={{ color: '#94a3b8' }}>V / Ctrl</b> Crouch</span>
          <span><b style={{ color: '#38bdf8' }}>E</b> Sit Chair</span>
          <span><b style={{ color: '#c084fc' }}>X</b> Sleep Bed</span>
          <span><b style={{ color: '#34d399' }}>C</b> Cupboard</span>
          <span><b style={{ color: '#fbbf24' }}>F</b> Doors / Vending / Lift</span>
          <span><b style={{ color: '#38bdf8' }}>L</b> Lights</span>
          <span><b style={{ color: '#38bdf8' }}>M</b> Campus Map</span>
        </div>
      )}
    </div>
  );
}
