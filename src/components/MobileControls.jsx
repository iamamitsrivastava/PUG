import React, { useEffect, useRef, useState } from 'react';
import {
  mobileControls,
  dispatchGameKey,
  isTouchOrCompactViewport,
  vendingBridge,
} from '../utils/worldSimulation';

const JOY_BASE = 120;
const JOY_MAX_RADIUS = 44;

function ActionButton({
  label,
  subLabel = '',
  accent = '#38bdf8',
  active = false,
  size = 'md',
  onPress,
}) {
  const dim = size === 'lg' ? 66 : 52;
  return (
    <button
      type="button"
      onTouchStart={(e) => {
        e.stopPropagation();
        e.preventDefault();
        onPress();
      }}
      onMouseDown={(e) => {
        e.stopPropagation();
        onPress();
      }}
      onClick={(e) => e.stopPropagation()}
      style={{
        width: `${dim}px`,
        height: `${dim}px`,
        borderRadius: '50%',
        background: active
          ? `radial-gradient(circle, ${accent}44 0%, rgba(15, 23, 42, 0.94) 85%)`
          : 'rgba(13, 18, 28, 0.84)',
        border: `2px solid ${active ? accent : `${accent}88`}`,
        boxShadow: active
          ? `0 0 18px ${accent}66, 0 6px 18px rgba(0,0,0,0.55)`
          : '0 6px 18px rgba(0,0,0,0.45)',
        color: '#f8fafc',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        lineHeight: 1.05,
        cursor: 'pointer',
        touchAction: 'none',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        backdropFilter: 'blur(8px)',
        padding: 0,
      }}
    >
      <span style={{ fontSize: size === 'lg' ? '12px' : '10.5px', fontWeight: 800, color: active ? '#ffffff' : accent }}>
        {label}
      </span>
      {subLabel && (
        <span style={{ fontSize: '8.5px', fontWeight: 700, color: '#cbd5e1', marginTop: '2px', letterSpacing: '0.3px' }}>
          {subLabel}
        </span>
      )}
    </button>
  );
}

/**
 * MobileControls
 * Full multi-touch virtual joystick (Left) + dedicated interactive action pad (Right).
 * Supports multi-touch simultaneous steering + camera drag + button presses on mobile/tablet.
 */
export function MobileControls() {
  const [autoMobile, setAutoMobile] = useState(() => isTouchOrCompactViewport());
  const [ctxSnap, setCtxSnap] = useState(() => ({
    sprintLock: mobileControls.sprintLock,
    crouchToggle: mobileControls.crouchToggle,
    touchModeEnabled: mobileControls.touchModeEnabled,
    nearChair: mobileControls.nearChair,
    isSitting: mobileControls.isSitting,
    nearBed: mobileControls.nearBed,
    isSleeping: mobileControls.isSleeping,
  }));
  const [vendingOpen, setVendingOpen] = useState(Boolean(vendingBridge.activeMachine));

  const knobRef = useRef(null);
  const ringRef = useRef(null);
  const padRef = useRef(null);
  const activeTouchIdRef = useRef(null);
  const mouseDraggingRef = useRef(false);

  useEffect(() => mobileControls.subscribe(setCtxSnap), []);
  useEffect(() => vendingBridge.subscribe((s) => setVendingOpen(Boolean(s.activeMachine))), []);

  useEffect(() => {
    const onResize = () => setAutoMobile(isTouchOrCompactViewport());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const showControls = ctxSnap.touchModeEnabled !== null ? ctxSnap.touchModeEnabled : autoMobile;

  const updateKnobVisual = (nx, ny, mag) => {
    if (knobRef.current) {
      knobRef.current.style.transform = `translate3d(${nx * JOY_MAX_RADIUS}px, ${-ny * JOY_MAX_RADIUS}px, 0)`;
    }
    if (ringRef.current) {
      ringRef.current.style.borderColor = mag > 0.86
        ? 'rgba(251, 191, 36, 0.92)'
        : mag > 0.08
          ? 'rgba(56, 189, 248, 0.82)'
          : 'rgba(148, 163, 184, 0.42)';
    }
  };

  const applyClientPos = (clientX, clientY) => {
    const pad = padRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(JOY_MAX_RADIUS, dist);
    const angle = Math.atan2(dy, dx);
    const nx = (Math.cos(angle) * clamped) / JOY_MAX_RADIUS;
    const ny = -(Math.sin(angle) * clamped) / JOY_MAX_RADIUS;
    const mag = clamped / JOY_MAX_RADIUS;
    mobileControls.setJoystick(nx, ny);
    updateKnobVisual(nx, ny, mag);
  };

  const resetJoystick = () => {
    activeTouchIdRef.current = null;
    mouseDraggingRef.current = false;
    mobileControls.setJoystick(0, 0);
    updateKnobVisual(0, 0, 0);
  };

  useEffect(() => {
    if (!showControls) {
      resetJoystick();
    }
  }, [showControls]);

  useEffect(() => {
    const onWinMouseMove = (e) => {
      if (!mouseDraggingRef.current) return;
      applyClientPos(e.clientX, e.clientY);
    };
    const onWinMouseUp = () => {
      if (mouseDraggingRef.current) resetJoystick();
    };
    window.addEventListener('mousemove', onWinMouseMove);
    window.addEventListener('mouseup', onWinMouseUp);
    return () => {
      window.removeEventListener('mousemove', onWinMouseMove);
      window.removeEventListener('mouseup', onWinMouseUp);
    };
  }, []);

  if (vendingOpen) return null;

  return (
    <>
      {/* Optional Desktop Touch-Pad Toggle (Bottom-Center-Right above controls when on desktop) */}
      {!autoMobile && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            mobileControls.setTouchMode(!showControls);
          }}
          style={{
            position: 'absolute',
            bottom: 62,
            right: 20,
            zIndex: 18,
            background: showControls ? 'rgba(56, 189, 248, 0.24)' : 'rgba(15, 23, 42, 0.84)',
            color: showControls ? '#38bdf8' : '#cbd5e1',
            border: `1px solid ${showControls ? 'rgba(56,189,248,0.6)' : 'rgba(255,255,255,0.14)'}`,
            borderRadius: '10px',
            padding: '7px 12px',
            fontSize: '11px',
            fontWeight: 700,
            cursor: 'pointer',
            backdropFilter: 'blur(8px)',
          }}
        >
          {showControls ? 'Touch Pad: ON' : 'Touch Pad: OFF'}
        </button>
      )}

      {showControls && (
        <>
          {/* LEFT: Analog Virtual Movement Joystick + Run Toggle */}
          <div
            style={{
              position: 'absolute',
              bottom: 'max(18px, env(safe-area-inset-bottom, 18px))',
              left: 'max(16px, env(safe-area-inset-left, 16px))',
              zIndex: 18,
              display: 'flex',
              alignItems: 'flex-end',
              gap: '12px',
              touchAction: 'none',
            }}
          >
            <div
              ref={(el) => {
                padRef.current = el;
                ringRef.current = el;
              }}
              onTouchStart={(e) => {
                e.stopPropagation();
                if (e.cancelable) e.preventDefault();
                if (activeTouchIdRef.current === null && e.changedTouches.length > 0) {
                  const t = e.changedTouches[0];
                  activeTouchIdRef.current = t.identifier;
                  applyClientPos(t.clientX, t.clientY);
                }
              }}
              onTouchMove={(e) => {
                e.stopPropagation();
                if (e.cancelable) e.preventDefault();
                for (let i = 0; i < e.changedTouches.length; i++) {
                  const t = e.changedTouches[i];
                  if (t.identifier === activeTouchIdRef.current) {
                    applyClientPos(t.clientX, t.clientY);
                    break;
                  }
                }
              }}
              onTouchEnd={(e) => {
                e.stopPropagation();
                for (let i = 0; i < e.changedTouches.length; i++) {
                  if (e.changedTouches[i].identifier === activeTouchIdRef.current) {
                    resetJoystick();
                    break;
                  }
                }
              }}
              onTouchCancel={(e) => {
                e.stopPropagation();
                resetJoystick();
              }}
              onMouseDown={(e) => {
                e.stopPropagation();
                mouseDraggingRef.current = true;
                applyClientPos(e.clientX, e.clientY);
              }}
              style={{
                position: 'relative',
                width: `${JOY_BASE}px`,
                height: `${JOY_BASE}px`,
                borderRadius: '50%',
                background: 'radial-gradient(circle, rgba(15,23,42,0.72) 45%, rgba(30,41,59,0.88) 100%)',
                border: '2px solid rgba(148, 163, 184, 0.42)',
                boxShadow: '0 10px 28px rgba(0,0,0,0.55), inset 0 0 18px rgba(56,189,248,0.12)',
                backdropFilter: 'blur(8px)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                touchAction: 'none',
              }}
            >
              <span style={{ position: 'absolute', top: 6, fontSize: '9px', fontWeight: 800, color: '#64748b', pointerEvents: 'none' }}>▲</span>
              <span style={{ position: 'absolute', bottom: 6, fontSize: '9px', fontWeight: 800, color: '#64748b', pointerEvents: 'none' }}>▼</span>
              <span style={{ position: 'absolute', left: 8, fontSize: '9px', fontWeight: 800, color: '#64748b', pointerEvents: 'none' }}>◀</span>
              <span style={{ position: 'absolute', right: 8, fontSize: '9px', fontWeight: 800, color: '#64748b', pointerEvents: 'none' }}>▶</span>

              <div
                ref={knobRef}
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '50%',
                  background: 'radial-gradient(circle at 35% 30%, #7dd3fc 0%, #0284c7 65%, #0369a1 100%)',
                  border: '2px solid rgba(255,255,255,0.75)',
                  boxShadow: '0 4px 16px rgba(56, 189, 248, 0.55)',
                  pointerEvents: 'none',
                  transition: 'transform 0.03s linear',
                }}
              />
            </div>

            <ActionButton
              label={ctxSnap.sprintLock ? 'RUN ON' : 'RUN'}
              subLabel="SPRINT"
              accent="#fbbf24"
              active={ctxSnap.sprintLock}
              onPress={() => mobileControls.toggleSprintLock()}
            />
          </div>

          {/* RIGHT: Ergonomic Action Buttons Cluster for Every Game Function */}
          <div
            style={{
              position: 'absolute',
              bottom: 'max(18px, env(safe-area-inset-bottom, 18px))',
              right: 'max(16px, env(safe-area-inset-right, 16px))',
              zIndex: 18,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-end',
              gap: '8px',
              touchAction: 'none',
            }}
          >
            {/* Top Row: Map, Lights, Cupboard */}
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <ActionButton
                label="MAP"
                subLabel="M"
                accent="#38bdf8"
                onPress={() => dispatchGameKey('KeyM')}
              />
              <ActionButton
                label="LIGHT"
                subLabel="L"
                accent="#fde047"
                onPress={() => dispatchGameKey('KeyL')}
              />
              <ActionButton
                label="CABINET"
                subLabel="C"
                accent="#34d399"
                onPress={() => dispatchGameKey('KeyC')}
              />
            </div>

            {/* Middle Row: Sit Chair, Sleep Bed, Use (Door / Vending / Lift / Switch) */}
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <ActionButton
                label={ctxSnap.isSitting ? 'STAND' : 'SIT'}
                subLabel="E"
                accent="#38bdf8"
                active={ctxSnap.nearChair || ctxSnap.isSitting}
                onPress={() => dispatchGameKey('KeyE')}
              />
              <ActionButton
                label={ctxSnap.isSleeping ? 'WAKE' : 'SLEEP'}
                subLabel="X"
                accent="#c084fc"
                active={ctxSnap.nearBed || ctxSnap.isSleeping}
                onPress={() => dispatchGameKey('KeyX')}
              />
              <ActionButton
                label="USE"
                subLabel="F"
                accent="#fbbf24"
                active={true}
                onPress={() => dispatchGameKey('KeyF')}
              />
            </div>

            {/* Bottom Row: Crouch + Jump */}
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <ActionButton
                label={ctxSnap.crouchToggle ? 'STAND' : 'CROUCH'}
                subLabel="V"
                accent="#94a3b8"
                active={ctxSnap.crouchToggle}
                onPress={() => mobileControls.toggleCrouch()}
              />
              <ActionButton
                label="JUMP"
                subLabel="SPACE"
                accent="#38bdf8"
                size="lg"
                onPress={() => mobileControls.triggerJump()}
              />
            </div>
          </div>
        </>
      )}
    </>
  );
}
