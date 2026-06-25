import { useState, useEffect, useRef } from 'react';
import { useAwareness } from '../hooks/useAwareness';

function Crown() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" style={{ color: '#f59e0b' }}>
      <path d="M3 17l1.5-8L9 13l3-7 3 7 4.5-4L21 17H3z"/>
    </svg>
  );
}

export function UserPresence({
  provider, myUsername, myColor, isHost, hostClientId,
  onKickUser, onTransferHost, isDark,
}) {
  const [open, setOpen] = useState(false);
  const others = useAwareness(provider);
  const total = others.length + 1;
  const panelRef = useRef(null);
  const myClientId = provider?.awareness?.clientID;

  const c = isDark ? darkC : lightC;

  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const allUsers = [
    { clientId: myClientId, name: myUsername || 'You', color: myColor || '#6366f1', isMe: true },
    ...others.map(u => ({ ...u, isMe: false })),
  ];

  return (
    <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }} ref={panelRef}>
      {/* Clickable trigger */}
      <button
        onClick={() => setOpen(v => !v)}
        title="View all users"
        style={{
          display: 'flex', alignItems: 'center', gap: 8, background: 'none',
          border: 'none', cursor: 'pointer', padding: '2px 6px', borderRadius: 8,
          transition: 'background 150ms',
        }}
        onMouseEnter={e => { e.currentTarget.style.background = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)'; }}
        onMouseLeave={e => { e.currentTarget.style.background = 'none'; }}
      >
        {/* Stacked avatars */}
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <Avatar name={myUsername || 'Y'} color={myColor || '#6366f1'} title={`${myUsername || 'You'} (you)`} ring isDark={isDark} />
          {others.slice(0, 4).map((u) => (
            <Avatar key={u.clientId} name={u.name} color={u.color} title={u.name} offset isDark={isDark} />
          ))}
          {others.length > 4 && (
            <div style={{ width: 28, height: 28, borderRadius: '50%', background: isDark ? '#3c3c3c' : '#e2e8f0', border: `2px solid ${isDark ? '#252526' : '#fff'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 600, color: isDark ? '#ccc' : '#475569', marginLeft: -6 }}>
              +{others.length - 4}
            </div>
          )}
        </div>

        {/* Live count badge */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '3px 8px', background: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)', borderRadius: 20 }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#22c55e', boxShadow: '0 0 0 2px rgba(34,197,94,0.2)', flexShrink: 0, animation: 'pulse 2s ease-in-out infinite' }} />
          <span style={{ fontSize: 11, fontWeight: 500, color: isDark ? '#cccccc' : '#475569' }}>
            {total} {total === 1 ? 'user' : 'users'}
          </span>
        </div>
      </button>

      {/* Popover panel */}
      {open && (
        <div style={{
          position: 'absolute', top: 'calc(100% + 8px)', left: 0, zIndex: 100,
          background: isDark ? '#2d2d30' : '#fff',
          border: `1px solid ${isDark ? '#3c3c3c' : '#e2e8f0'}`,
          borderRadius: 12, boxShadow: '0 10px 30px rgba(0,0,0,0.2)',
          minWidth: 256, overflow: 'hidden',
          animation: 'fadeIn 150ms both',
        }}>
          <div style={{ padding: '10px 14px', borderBottom: `1px solid ${isDark ? '#3c3c3c' : '#f1f5f9'}` }}>
            <p style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.05em', color: isDark ? '#888' : '#94a3b8' }}>
              PARTICIPANTS — {total}
            </p>
          </div>

          {allUsers.map(user => {
            const isThisHost = user.clientId === hostClientId;
            const canKick = isHost && !user.isMe && !isThisHost;
            const canPromote = isHost && !user.isMe && !isThisHost;

            return (
              <div key={user.clientId} style={{
                display: 'flex', alignItems: 'center', gap: 10,
                padding: '9px 14px',
                background: user.isMe ? (isDark ? 'rgba(99,102,241,0.1)' : 'rgba(99,102,241,0.05)') : 'transparent',
                transition: 'background 100ms',
              }}>
                <div style={{ width: 28, height: 28, borderRadius: '50%', background: user.color, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 12, fontWeight: 700, flexShrink: 0 }}>
                  {user.name[0]?.toUpperCase()}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <span style={{ fontSize: 13, fontWeight: 500, color: isDark ? '#cccccc' : '#1e293b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {user.name}{user.isMe ? ' (you)' : ''}
                    </span>
                    {isThisHost && <Crown />}
                  </div>
                  {isThisHost && <span style={{ fontSize: 10, color: '#f59e0b', fontWeight: 600 }}>HOST</span>}
                </div>
                {/* Host action buttons */}
                {canPromote && (
                  <button
                    onClick={() => { onTransferHost?.(user.clientId); setOpen(false); }}
                    title={`Make ${user.name} host`}
                    style={iconBtn}
                    onMouseEnter={e => { e.currentTarget.style.background = 'rgba(245,158,11,0.12)'; e.currentTarget.style.color = '#f59e0b'; }}
                    onMouseLeave={e => { e.currentTarget.style.background = 'none'; e.currentTarget.style.color = isDark ? '#888' : '#94a3b8'; }}
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M3 17l1.5-8L9 13l3-7 3 7 4.5-4L21 17H3z"/>
                    </svg>
                  </button>
                )}
                {canKick && (
                  <button
                    onClick={() => { onKickUser(user.clientId); setOpen(false); }}
                    title={`Remove ${user.name}`}
                    style={{ ...iconBtn, color: isDark ? '#ef4444' : '#ef4444' }}
                    onMouseEnter={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.12)'; }}
                    onMouseLeave={e => { e.currentTarget.style.background = 'none'; }}
                  >
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none">
                      <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
                    </svg>
                  </button>
                )}
              </div>
            );
          })}

          {isHost && (
            <div style={{ padding: '8px 14px', borderTop: `1px solid ${isDark ? '#3c3c3c' : '#f1f5f9'}` }}>
              <p style={{ fontSize: 10, color: isDark ? '#555' : '#94a3b8' }}>
                👑 Crown = make host · ✕ = remove
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Avatar({ name, color, title, ring, offset, isDark }) {
  return (
    <div
      title={title}
      style={{
        width: 28, height: 28, borderRadius: '50%', background: color,
        border: `2px solid ${ring ? '#6366f1' : (isDark ? '#252526' : '#fff')}`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: '#fff', fontSize: 11, fontWeight: 700,
        marginLeft: offset ? -6 : 0,
        boxShadow: ring ? '0 0 0 2px rgba(99,102,241,0.3)' : '0 1px 4px rgba(0,0,0,0.15)',
        flexShrink: 0, cursor: 'default', transition: 'transform 150ms',
      }}
    >
      {name[0]?.toUpperCase()}
    </div>
  );
}

const iconBtn = {
  width: 26, height: 26, borderRadius: 6, border: 'none', background: 'none',
  display: 'flex', alignItems: 'center', justifyContent: 'center',
  cursor: 'pointer', transition: 'background 120ms, color 120ms',
  color: '#888', padding: 0, flexShrink: 0, fontFamily: 'inherit',
};

const darkC = { bg: '#252526', border: '#3c3c3c', text: '#cccccc' };
const lightC = { bg: '#f3f3f3', border: '#e5e5e5', text: '#333333' };
