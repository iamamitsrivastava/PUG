import React, { useEffect, useRef, useState } from 'react';
import { npcChatBridge, playerTelemetry } from '../utils/worldSimulation';
import {
  QUICK_CHAT_PROMPTS,
  formatFloorName,
  generateStudentReply,
} from '../utils/studentChatEngine';
import { speakStudentLine } from '../utils/hostelAudio';

export function StudentChatModal() {
  const [activeNpc, setActiveNpc] = useState(() => npcChatBridge.activeNpc);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    return npcChatBridge.subscribe((npc) => {
      setActiveNpc(npc);
      if (npc) {
        const floorText = formatFloorName(npc.floorIdx);
        const opener =
          npc.initialLine ||
          `Hey! I'm ${npc.name} here on the ${floorText}. Ask me anything about the hostel, rooms, washrooms, or campus.`;
        setMessages([
          { id: `npc-open-${Date.now()}`, sender: 'npc', author: npc.name, text: opener },
        ]);
        setDraft('');
        setTimeout(() => inputRef.current?.focus(), 20);
      } else {
        setMessages([]);
        setDraft('');
      }
    });
  }, []);

  useEffect(() => {
    if (!listRef.current) return;
    listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages]);

  useEffect(() => {
    if (!activeNpc) return undefined;
    const onEsc = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        npcChatBridge.closeChat();
      }
    };
    window.addEventListener('keydown', onEsc, true);
    return () => window.removeEventListener('keydown', onEsc, true);
  }, [activeNpc]);

  if (!activeNpc) return null;

  const sendMessage = (textToSend) => {
    const clean = String(textToSend ?? draft).trim();
    if (!clean) return;

    const replyText = generateStudentReply(
      {
        ...activeNpc,
        playerX: playerTelemetry.x,
        playerY: playerTelemetry.y,
        playerZ: playerTelemetry.z,
      },
      clean
    );

    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, sender: 'player', author: 'You', text: clean },
      { id: `n-${Date.now() + 1}`, sender: 'npc', author: activeNpc.name, text: replyText },
    ]);
    setDraft('');
    if (voiceEnabled) {
      speakStudentLine(replyText, activeNpc.voiceIdx ?? 0);
    }
    setTimeout(() => inputRef.current?.focus(), 10);
  };

  return (
    <div
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{
        position: 'absolute',
        bottom: '62px',
        left: '50%',
        transform: 'translateX(-50%)',
        width: 'min(480px, calc(100vw - 32px))',
        background: 'rgba(10, 15, 28, 0.92)',
        backdropFilter: 'blur(14px)',
        border: '1px solid rgba(56, 189, 248, 0.42)',
        borderRadius: '14px',
        boxShadow: '0 18px 48px rgba(0, 0, 0, 0.65)',
        color: '#f8fafc',
        zIndex: 60,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '10px 14px',
          background: 'rgba(30, 41, 59, 0.72)',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: '12px',
              height: '12px',
              borderRadius: '50%',
              background: activeNpc.shirt || '#38bdf8',
              border: '2px solid #e2e8f0',
              boxShadow: '0 0 8px rgba(56,189,248,0.6)',
            }}
          />
          <div>
            <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#f8fafc', lineHeight: 1.2 }}>
              {activeNpc.name}
            </div>
            <div style={{ fontSize: '10.5px', color: '#38bdf8', fontWeight: 600 }}>
              {formatFloorName(activeNpc.floorIdx)} • Azad Bhawan Student
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            onClick={() => setVoiceEnabled((v) => !v)}
            style={{
              background: voiceEnabled ? 'rgba(56,189,248,0.18)' : 'rgba(148,163,184,0.14)',
              color: voiceEnabled ? '#38bdf8' : '#94a3b8',
              border: '1px solid rgba(148,163,184,0.28)',
              borderRadius: '7px',
              padding: '4px 8px',
              fontSize: '10.5px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {voiceEnabled ? 'Voice ON' : 'Voice OFF'}
          </button>
          <button
            type="button"
            onClick={() => npcChatBridge.closeChat()}
            style={{
              background: 'rgba(239, 68, 68, 0.16)',
              color: '#fca5a5',
              border: '1px solid rgba(239, 68, 68, 0.35)',
              borderRadius: '7px',
              padding: '4px 9px',
              fontSize: '11px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Close [Esc]
          </button>
        </div>
      </div>

      {/* Chat Log */}
      <div
        ref={listRef}
        style={{
          padding: '12px 14px',
          maxHeight: '190px',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
        }}
      >
        {messages.map((m) => {
          const isPlayer = m.sender === 'player';
          return (
            <div
              key={m.id}
              style={{
                alignSelf: isPlayer ? 'flex-end' : 'flex-start',
                maxWidth: '84%',
                background: isPlayer ? 'rgba(37, 99, 235, 0.85)' : 'rgba(30, 41, 59, 0.92)',
                border: isPlayer
                  ? '1px solid rgba(96, 165, 250, 0.45)'
                  : '1px solid rgba(148, 163, 184, 0.25)',
                borderRadius: isPlayer ? '12px 12px 2px 12px' : '12px 12px 12px 2px',
                padding: '7px 11px',
                fontSize: '12.5px',
                lineHeight: 1.4,
              }}
            >
              <div
                style={{
                  fontSize: '10px',
                  fontWeight: 700,
                  color: isPlayer ? '#bfdbfe' : '#38bdf8',
                  marginBottom: '2px',
                }}
              >
                {m.author}
              </div>
              <div>{m.text}</div>
            </div>
          );
        })}
      </div>

      {/* Quick Replies */}
      <div
        style={{
          padding: '0 14px 8px',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '6px',
        }}
      >
        {QUICK_CHAT_PROMPTS.map((chip) => (
          <button
            key={chip}
            type="button"
            onClick={() => sendMessage(chip)}
            style={{
              background: 'rgba(15, 23, 42, 0.85)',
              color: '#cbd5e1',
              border: '1px solid rgba(56, 189, 248, 0.26)',
              borderRadius: '999px',
              padding: '3px 9px',
              fontSize: '10.5px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {chip}
          </button>
        ))}
      </div>

      {/* Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
        style={{
          display: 'flex',
          gap: '8px',
          padding: '10px 12px',
          borderTop: '1px solid rgba(255,255,255,0.08)',
          background: 'rgba(15, 23, 42, 0.85)',
        }}
      >
        <input
          ref={inputRef}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.stopPropagation()}
          onKeyUp={(e) => e.stopPropagation()}
          placeholder={`Message ${activeNpc.name}...`}
          style={{
            flex: 1,
            background: 'rgba(30, 41, 59, 0.92)',
            border: '1px solid rgba(148, 163, 184, 0.35)',
            borderRadius: '8px',
            padding: '8px 11px',
            color: '#f8fafc',
            fontSize: '12.5px',
            outline: 'none',
          }}
        />
        <button
          type="submit"
          style={{
            background: '#0284c7',
            color: '#ffffff',
            border: 'none',
            borderRadius: '8px',
            padding: '0 15px',
            fontSize: '12px',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          Send
        </button>
      </form>
    </div>
  );
}
