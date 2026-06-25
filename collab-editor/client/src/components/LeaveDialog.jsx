import { useState } from 'react';

export function LeaveDialog({ isHost, otherUsers, onExport, onLeave, onCancel, isDark }) {
  const [choice, setChoice] = useState('random');
  const [targetId, setTargetId] = useState(otherUsers[0]?.clientId ?? null);

  const bg     = isDark ? '#1e1e1e' : '#ffffff';
  const border = isDark ? '#3c3c3c' : '#e2e8f0';
  const text   = isDark ? '#cccccc' : '#1e293b';
  const muted  = isDark ? '#888888' : '#64748b';
  const insetBg = isDark ? '#2d2d30' : '#f8fafc';

  const handleLeave = () => {
    if (isHost && choice === 'specific' && targetId) {
      onLeave(Number(targetId));
    } else {
      onLeave(null);
    }
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 500,
      background: 'rgba(0,0,0,0.72)', backdropFilter: 'blur(6px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      animation: 'fadeIn 180ms both',
    }}>
      <div style={{
        background: bg, border: `1px solid ${border}`,
        borderRadius: 20, padding: '36px 40px',
        maxWidth: 420, width: '100%', margin: '0 16px',
        boxShadow: '0 24px 64px rgba(0,0,0,0.4)',
      }}>
        <div style={{ fontSize: 36, textAlign: 'center', marginBottom: 12 }}>👋</div>
        <h2 style={{ fontSize: 18, fontWeight: 700, color: text, textAlign: 'center', marginBottom: 6 }}>
          Leaving workspace
        </h2>
        <p style={{ fontSize: 13, color: muted, textAlign: 'center', lineHeight: 1.65, marginBottom: 22 }}>
          You are leaving this workspace. Your edits may be lost.
        </p>

        {isHost && otherUsers.length > 0 && (
          <div style={{
            background: insetBg, border: `1px solid ${border}`,
            borderRadius: 12, padding: '14px 16px', marginBottom: 20,
          }}>
            <p style={{
              fontSize: 11, fontWeight: 700, letterSpacing: '0.06em',
              color: '#f59e0b', marginBottom: 12,
              display: 'flex', alignItems: 'center', gap: 6,
            }}>
              👑 YOU ARE THE HOST
            </p>
            <label style={{
              display: 'flex', alignItems: 'center', gap: 9,
              marginBottom: 10, cursor: 'pointer',
            }}>
              <input
                type="radio" name="hc" checked={choice === 'random'}
                onChange={() => setChoice('random')}
                style={{ accentColor: '#6366f1', width: 14, height: 14 }}
              />
              <span style={{ fontSize: 13, color: text }}>Auto-assign a new host randomly</span>
            </label>
            <label style={{
              display: 'flex', alignItems: 'center', gap: 9,
              cursor: 'pointer', flexWrap: 'wrap',
            }}>
              <input
                type="radio" name="hc" checked={choice === 'specific'}
                onChange={() => setChoice('specific')}
                style={{ accentColor: '#6366f1', width: 14, height: 14 }}
              />
              <span style={{ fontSize: 13, color: text }}>Transfer host to:</span>
              {choice === 'specific' && (
                <select
                  value={targetId ?? ''}
                  onChange={e => setTargetId(e.target.value)}
                  style={{
                    flex: 1, minWidth: 120, padding: '4px 8px',
                    border: `1px solid ${border}`, borderRadius: 7,
                    background: bg, color: text, fontSize: 12,
                    fontFamily: 'inherit', outline: 'none',
                  }}
                >
                  {otherUsers.map(u => (
                    <option key={u.clientId} value={u.clientId}>{u.name}</option>
                  ))}
                </select>
              )}
            </label>
          </div>
        )}

        {isHost && otherUsers.length === 0 && (
          <div style={{
            background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.25)',
            borderRadius: 10, padding: '10px 14px', marginBottom: 20,
          }}>
            <p style={{ fontSize: 12, color: '#f59e0b', textAlign: 'center' }}>
              👑 You're the only person here. The room will be unhosted when you leave.
            </p>
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
          <Dbtn
            onClick={onExport}
            style={{
              background: isDark ? 'rgba(99,102,241,0.12)' : '#e0e7ff',
              color: '#6366f1', border: '1px solid rgba(99,102,241,0.3)',
            }}
          >
            Export
          </Dbtn>
          <Dbtn
            onClick={handleLeave}
            style={{
              background: 'rgba(239,68,68,0.08)',
              color: '#ef4444', border: '1px solid rgba(239,68,68,0.25)',
            }}
          >
            Leave
          </Dbtn>
          <Dbtn
            onClick={onCancel}
            style={{
              background: isDark ? 'rgba(255,255,255,0.04)' : '#f8fafc',
              color: muted, border: `1px solid ${border}`,
            }}
          >
            Cancel
          </Dbtn>
        </div>
      </div>
    </div>
  );
}

function Dbtn({ onClick, style, children }) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: '10px', border: 'none', borderRadius: 10,
        fontSize: 13, fontWeight: 600, cursor: 'pointer',
        transition: 'opacity 150ms', fontFamily: 'inherit',
        ...style,
      }}
      onMouseEnter={e => { e.currentTarget.style.opacity = '0.8'; }}
      onMouseLeave={e => { e.currentTarget.style.opacity = '1'; }}
    >
      {children}
    </button>
  );
}
