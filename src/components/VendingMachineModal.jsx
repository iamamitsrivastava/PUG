import React, { useEffect, useState } from 'react';
import { VENDING_CATEGORIES, VENDING_ITEMS } from '../utils/vendingCatalog';
import { vendingBridge } from '../utils/worldSimulation';
import { playVendingDispenseSound } from '../utils/hostelAudio';

/**
 * Interactive "Crazzy" Vending Touchscreen Screen (White Bezel Kiosk inspired by Image 2)
 * Opens via [F] near any corridor vending machine.
 */
export function VendingMachineModal() {
  const [snap, setSnap] = useState(() => ({
    activeMachine: vendingBridge.activeMachine,
    walletBalance: vendingBridge.walletBalance,
    purchasedItems: [...vendingBridge.purchasedItems],
  }));
  const [activeCategory, setActiveCategory] = useState('all');
  const [dispensingItem, setDispensingItem] = useState(null);
  const [statusBanner, setStatusBanner] = useState('');

  useEffect(() => vendingBridge.subscribe(setSnap), []);

  useEffect(() => {
    if (!snap.activeMachine) {
      setDispensingItem(null);
      setStatusBanner('');
      return undefined;
    }
    const onEsc = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        vendingBridge.closeVending();
      }
    };
    window.addEventListener('keydown', onEsc, true);
    return () => window.removeEventListener('keydown', onEsc, true);
  }, [snap.activeMachine]);

  if (!snap.activeMachine) return null;

  const filteredItems =
    activeCategory === 'all'
      ? VENDING_ITEMS
      : VENDING_ITEMS.filter((it) => it.category === activeCategory);

  const handleOrder = (item) => {
    if (dispensingItem) return;
    if (snap.walletBalance < item.price) {
      setStatusBanner('Low balance! Click + ₹200 Top Up to add Hostel Wallet credit.');
      return;
    }
    setDispensingItem(item);
    setStatusBanner(`Dispensing ${item.code} (${item.name})... Please wait`);
    playVendingDispenseSound();

    setTimeout(() => {
      vendingBridge.recordPurchase(item);
      setDispensingItem(null);
      setStatusBanner(`Collected ${item.name} from the Push tray! (-₹${item.price})`);
    }, 850);
  };

  return (
    <div
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(2, 6, 23, 0.72)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 75,
        padding: '16px',
        fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
      }}
    >
      {/* Signature White-Bezel Crazzy Kiosk Display Tablet */}
      <div
        style={{
          width: 'min(760px, 100%)',
          maxHeight: '88vh',
          background: '#f8fafc',
          borderRadius: '22px',
          padding: '14px',
          boxShadow: '0 26px 70px rgba(0, 0, 0, 0.75)',
          border: '3px solid #e2e8f0',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Inner Red/Slate Digital Screen */}
        <div
          style={{
            background: '#0f172a',
            borderRadius: '14px',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            color: '#f8fafc',
          }}
        >
          {/* Red Brand Top Banner matching machine header */}
          <div
            style={{
              background: 'linear-gradient(90deg, #b91c1c, #dc2626)',
              padding: '12px 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              flexWrap: 'wrap',
            }}
          >
            <div>
              <div style={{ fontSize: '20px', fontWeight: 900, fontStyle: 'italic', letterSpacing: '0.4px' }}>
                Crăzzy Smart Vending
              </div>
              <div style={{ fontSize: '11px', opacity: 0.9, fontWeight: 600 }}>
                Azad Bhawan ({snap.activeMachine.floorIdx === 0 ? 'Ground Floor' : `Floor ${snap.activeMachine.floorIdx}`}) • Customer Care: 75750 75008/09
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div
                style={{
                  background: 'rgba(15, 23, 42, 0.85)',
                  border: '1px solid rgba(255,255,255,0.28)',
                  borderRadius: '8px',
                  padding: '5px 10px',
                  fontSize: '12px',
                  fontWeight: 800,
                  color: '#4ade80',
                }}
              >
                Wallet: ₹{snap.walletBalance}
              </div>
              <button
                type="button"
                onClick={() => vendingBridge.topUpWallet(200)}
                style={{
                  background: '#fbbf24',
                  color: '#0f172a',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '6px 10px',
                  fontSize: '11px',
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                + ₹200
              </button>
              <button
                type="button"
                onClick={() => vendingBridge.closeVending()}
                style={{
                  background: 'rgba(15, 23, 42, 0.92)',
                  color: '#f8fafc',
                  border: '1px solid rgba(255,255,255,0.25)',
                  borderRadius: '8px',
                  padding: '6px 11px',
                  fontSize: '11.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Close [Esc]
              </button>
            </div>
          </div>

          {/* Dispensing / Status Bar */}
          {(dispensingItem || statusBanner) && (
            <div
              style={{
                background: dispensingItem ? 'rgba(56, 189, 248, 0.22)' : 'rgba(34, 197, 94, 0.16)',
                borderBottom: '1px solid rgba(148, 163, 184, 0.22)',
                padding: '9px 16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: '12.5px',
                fontWeight: 700,
                color: dispensingItem ? '#7dd3fc' : '#86efac',
              }}
            >
              <span>{statusBanner}</span>
              {dispensingItem && <span style={{ fontSize: '11px', color: '#bae6fd' }}>DROPPING TO PUSH TRAY...</span>}
            </div>
          )}

          {/* Category Filter Strip */}
          <div
            style={{
              display: 'flex',
              gap: '6px',
              padding: '10px 14px',
              background: '#1e293b',
              borderBottom: '1px solid rgba(148, 163, 184, 0.16)',
              overflowX: 'auto',
            }}
          >
            {VENDING_CATEGORIES.map((cat) => {
              const active = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  style={{
                    background: active ? '#dc2626' : 'rgba(15, 23, 42, 0.72)',
                    color: active ? '#ffffff' : '#cbd5e1',
                    border: active ? '1px solid #f87171' : '1px solid rgba(148, 163, 184, 0.25)',
                    borderRadius: '999px',
                    padding: '5px 12px',
                    fontSize: '11.5px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {/* Product Grid */}
          <div
            style={{
              padding: '14px',
              maxHeight: '46vh',
              overflowY: 'auto',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
              gap: '10px',
            }}
          >
            {filteredItems.map((item) => (
              <div
                key={item.id}
                style={{
                  background: 'rgba(30, 41, 59, 0.85)',
                  border: '1px solid rgba(148, 163, 184, 0.22)',
                  borderRadius: '11px',
                  padding: '10px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '8px',
                }}
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <span
                      style={{
                        background: '#020617',
                        color: '#fbbf24',
                        fontSize: '10px',
                        fontWeight: 800,
                        padding: '2px 6px',
                        borderRadius: '5px',
                        fontFamily: 'ui-monospace, monospace',
                      }}
                    >
                      {item.code}
                    </span>
                    <span
                      style={{
                        background: `${item.color}33`,
                        color: '#e2e8f0',
                        border: `1px solid ${item.color}`,
                        fontSize: '9.5px',
                        fontWeight: 700,
                        padding: '1px 6px',
                        borderRadius: '999px',
                      }}
                    >
                      {item.badge}
                    </span>
                  </div>
                  <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#f8fafc', lineHeight: 1.25 }}>
                    {item.name}
                  </div>
                  <div style={{ fontSize: '10.5px', color: '#94a3b8', marginTop: '3px', lineHeight: 1.3 }}>
                    {item.desc}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '4px' }}>
                  <span style={{ fontSize: '13.5px', fontWeight: 800, color: '#4ade80' }}>
                    ₹{item.price}
                  </span>
                  <button
                    type="button"
                    disabled={Boolean(dispensingItem)}
                    onClick={() => handleOrder(item)}
                    style={{
                      background: dispensingItem ? '#475569' : '#0284c7',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '7px',
                      padding: '5px 11px',
                      fontSize: '11px',
                      fontWeight: 800,
                      cursor: dispensingItem ? 'not-allowed' : 'pointer',
                    }}
                  >
                    Order
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Collected Items Pocket Strip */}
          <div
            style={{
              padding: '9px 14px',
              background: '#090d16',
              borderTop: '1px solid rgba(148, 163, 184, 0.16)',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              overflowX: 'auto',
              fontSize: '11px',
            }}
          >
            <span style={{ color: '#94a3b8', fontWeight: 700, flexShrink: 0 }}>
              Collected ({snap.purchasedItems.length}):
            </span>
            {snap.purchasedItems.length === 0 ? (
              <span style={{ color: '#64748b' }}>Select any snack, drink, fresh meal, healthy pick, or essential above.</span>
            ) : (
              snap.purchasedItems.slice(0, 6).map((p, idx) => (
                <span
                  key={`${p.id}-${idx}`}
                  style={{
                    background: 'rgba(56, 189, 248, 0.16)',
                    border: '1px solid rgba(56, 189, 248, 0.35)',
                    color: '#e0f2fe',
                    borderRadius: '999px',
                    padding: '2px 8px',
                    whiteSpace: 'nowrap',
                    fontWeight: 600,
                  }}
                >
                  {p.name}
                </span>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
