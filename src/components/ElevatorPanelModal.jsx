import React, { useEffect, useState } from 'react';
import { NUM_FLOORS, elevatorBridge } from '../utils/worldSimulation';
import { playElevatorBell } from '../utils/hostelAudio';

const FLOORS = Array.from({ length: NUM_FLOORS }, (_, idx) => ({
  idx,
  badge: idx === 0 ? 'G' : String(idx),
  name: idx === 0 ? 'Ground' : `Floor ${idx}`,
}));

/**
 * Interactive Floor Selector Keypad displayed whenever the player steps inside the Lift Cabin.
 * Supports BOTH direct mouse click on numbered buttons (G, 1..7) and instant keyboard keys (0/G, 1..7).
 */
export function ElevatorPanelModal() {
  const [snap, setSnap] = useState(() => ({
    phase: elevatorBridge.phase,
    currentFloor: elevatorBridge.currentFloor,
    targetFloor: elevatorBridge.targetFloor,
    isPlayerInside: elevatorBridge.isPlayerInside,
    panelOpen: elevatorBridge.panelOpen,
  }));

  useEffect(() => elevatorBridge.subscribe(setSnap), []);

  if (!snap.isPlayerInside && !snap.panelOpen) return null;

  const statusText =
    snap.phase === 'moving'
      ? snap.targetFloor > snap.currentFloor
        ? `GOING UP ▲ Floor ${snap.targetFloor === 0 ? 'G' : snap.targetFloor}`
        : `GOING DOWN ▼ Floor ${snap.targetFloor === 0 ? 'G' : snap.targetFloor}`
      : snap.phase === 'closing'
        ? 'CLOSING DOORS...'
        : snap.phase === 'opening'
          ? 'DOORS OPENING'
          : 'SELECT FLOOR (0/G or 1–7)';

  return (
    <div
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{
        position: 'absolute',
        bottom: '84px',
        left: '50%',
        transform: 'translateX(-50%)',
        background: 'rgba(10, 15, 28, 0.90)',
        backdropFilter: 'blur(14px)',
        border: '1px solid rgba(56, 189, 248, 0.45)',
        borderRadius: '14px',
        padding: '12px 16px',
        boxShadow: '0 16px 40px rgba(0,0,0,0.6)',
        color: '#f8fafc',
        zIndex: 55,
        width: 'min(320px, 92vw)',
        fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
      }}
    >
      {/* Top Digital Display Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px', gap: '12px' }}>
        <div>
          <div style={{ fontSize: '11px', fontWeight: 800, color: '#38bdf8', letterSpacing: '0.6px' }}>
            HOSTEL LIFT CONTROL
          </div>
          <div style={{ fontSize: '11px', fontWeight: 600, color: '#cbd5e1', marginTop: '2px' }}>
            {statusText}
          </div>
        </div>
        <div style={{
          background: '#020617',
          border: '1px solid rgba(251, 191, 36, 0.45)',
          color: '#fbbf24',
          borderRadius: '8px',
          padding: '4px 12px',
          fontSize: '18px',
          fontWeight: 800,
          fontFamily: 'ui-monospace, SFMono-Regular, monospace',
        }}>
          {snap.currentFloor === 0 ? 'G' : snap.currentFloor}
        </div>
      </div>

      {/* Numbered Floor Grid: G (0), 1..7 */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(4, 1fr)',
        gap: '8px',
      }}>
        {FLOORS.map((f) => {
          const isCurrent = snap.currentFloor === f.idx && snap.phase === 'idle';
          const isTarget = snap.targetFloor === f.idx && snap.phase !== 'idle';
          return (
            <button
              key={f.idx}
              type="button"
              onClick={() => {
                playElevatorBell('press');
                elevatorBridge.requestFloor(f.idx);
              }}
              style={{
                background: isTarget
                  ? 'rgba(56, 189, 248, 0.35)'
                  : isCurrent
                    ? 'rgba(34, 197, 94, 0.25)'
                    : 'rgba(30, 41, 59, 0.90)',
                color: isTarget ? '#7dd3fc' : isCurrent ? '#86efac' : '#f8fafc',
                border: isTarget
                  ? '1px solid #38bdf8'
                  : isCurrent
                    ? '1px solid #4ade80'
                    : '1px solid rgba(148, 163, 184, 0.3)',
                borderRadius: '9px',
                padding: '8px 6px',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                lineHeight: 1.15,
              }}
            >
              <span style={{ fontSize: '15px', fontWeight: 800 }}>{f.badge}</span>
              <span style={{ fontSize: '9px', opacity: 0.78, marginTop: '2px' }}>{f.name}</span>
            </button>
          );
        })}
      </div>

      <div style={{ marginTop: '8px', fontSize: '10px', color: '#94a3b8', textAlign: 'center', fontWeight: 600 }}>
        Press <b style={{ color: '#fbbf24' }}>0 / G</b> or <b style={{ color: '#fbbf24' }}>1–7</b> anytime • Press <b style={{ color: '#38bdf8' }}>F</b> to toggle cursor click
      </div>
    </div>
  );
}
