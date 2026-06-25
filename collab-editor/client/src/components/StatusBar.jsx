// Languages Monaco has built-in validation for
const VALIDATABLE = new Set(['javascript', 'typescript', 'json', 'html', 'css', 'scss', 'less']);

export function StatusBar({ isConnected, latency, roomId, charCount, errorCount, language, onLeave, isDark }) {
  const latencyColor =
    latency === null      ? (isDark ? '#666' : '#94a3b8')
    : latency < 40        ? '#22c55e'
    : latency < 120       ? '#f59e0b'
    : '#ef4444';

  const bg = isConnected ? 'rgba(34,197,94,0.07)' : 'rgba(239,68,68,0.07)';
  const borderColor = isConnected ? 'rgba(34,197,94,0.25)' : 'rgba(239,68,68,0.25)';

  const textColor  = isDark ? '#888' : '#64748b';
  const labelColor = isDark ? '#555' : '#94a3b8';
  const codeColor  = isDark ? '#7dd3fc' : '#6366f1';
  const codeBg     = isDark ? 'rgba(125,211,252,0.1)' : '#e0e7ff';
  const divider    = { width: 1, height: 10, background: isDark ? '#3c3c3c' : '#e2e8f0', margin: '0 6px' };

  const canValidate = VALIDATABLE.has(language);

  return (
    <div style={{ height: 26, background: bg, borderTop: `1px solid ${borderColor}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 10px', flexShrink: 0, transition: 'background 400ms, border-color 400ms', gap: 8 }}>

      {/* LEFT: chars + latency */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
        <span style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.05em', color: labelColor }}>CHARS</span>
        <span style={{ fontSize: 11, color: textColor }}>{(charCount ?? 0).toLocaleString()}</span>
        <div style={divider} />
        <span style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.05em', color: labelColor }}>LATENCY</span>
        <span style={{ fontSize: 11, fontWeight: 600, color: latencyColor }}>{latency !== null ? `${latency}ms` : '—'}</span>
      </div>

      {/* CENTER: room */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
        <span style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.05em', color: labelColor }}>ROOM</span>
        <code style={{ fontFamily: '"Fira Code", monospace', fontSize: 11, color: codeColor, background: codeBg, padding: '1px 6px', borderRadius: 4 }}>
          {roomId}
        </code>
      </div>

      {/* RIGHT: error indicator + leave */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        {/* Error count — only meaningful for validatable languages */}
        {canValidate ? (
          errorCount > 0 ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" style={{ color: '#ef4444' }}>
                <path d="M12 9v4M12 17h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              <span style={{ fontSize: 11, fontWeight: 600, color: '#ef4444' }}>{errorCount} {errorCount === 1 ? 'error' : 'errors'}</span>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" style={{ color: '#22c55e' }}>
                <path d="M20 6L9 17L4 12" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              <span style={{ fontSize: 10, color: '#22c55e', fontWeight: 500 }}>No errors</span>
            </div>
          )
        ) : (
          <span style={{ fontSize: 10, color: isDark ? '#555' : '#94a3b8', fontStyle: 'italic' }}>no diagnostics</span>
        )}

        <div style={divider} />
        <button
          onClick={onLeave}
          style={{
            display: 'flex', alignItems: 'center', gap: 4,
            padding: '2px 8px', border: 'none',
            background: isDark ? 'rgba(239,68,68,0.1)' : 'rgba(239,68,68,0.08)',
            color: '#ef4444', borderRadius: 4, cursor: 'pointer',
            fontSize: 11, fontWeight: 600, fontFamily: 'inherit',
            transition: 'background 150ms',
          }}
          onMouseEnter={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.2)'; }}
          onMouseLeave={e => { e.currentTarget.style.background = isDark ? 'rgba(239,68,68,0.1)' : 'rgba(239,68,68,0.08)'; }}
        >
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none">
            <path d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          Leave
        </button>
      </div>
    </div>
  );
}
