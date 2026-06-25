import { useState } from 'react';
import { generateRoomId } from '../utils/roomUtils';
import { LANGUAGES, THEMES } from '../utils/constants';

const DEMO_LINES = [
  'const collab = new CollabEditor();',
  'await collab.connect(roomId);',
  'yDoc.getText("code").insert(0, "✨");',
  'provider.awareness.setLocalState({ user });',
  'editor.on("change", syncToAllPeers);',
  'redis.publish("room:abc", delta);',
];

export function RoomJoin({ onJoin, prefillRoom }) {
  const [username, setUsername]     = useState('');
  const [roomInput, setRoomInput]   = useState(prefillRoom?.roomId || '');
  const [language, setLanguage]     = useState(prefillRoom?.lang || 'javascript');
  const [theme, setTheme]           = useState('vs-dark');
  const [tab, setTab]               = useState(prefillRoom ? 'join' : 'create');
  const [error, setError]           = useState('');
  const [nameError, setNameError]   = useState('');
  const [isLoading, setIsLoading]   = useState(false);

  const validateName = () => {
    if (!username.trim()) { setNameError('Name is required'); return false; }
    setNameError('');
    return true;
  };

  const handleCreate = () => {
    if (!validateName()) return;
    setIsLoading(true);
    setTimeout(() => {
      onJoin(generateRoomId(), username.trim(), language, theme, true);
      setIsLoading(false);
    }, 400);
  };

  const handleJoin = () => {
    if (!validateName()) return;
    const id = roomInput.trim();
    if (!id) { setError('Please enter a room ID'); return; }
    setError('');
    setIsLoading(true);
    setTimeout(() => {
      onJoin(id, username.trim(), language, theme, false);
      setIsLoading(false);
    }, 400);
  };

  return (
    <div style={s.page}>
      {/* Animated background blobs */}
      <div style={s.blob1} /><div style={s.blob2} /><div style={s.blob3} />
      <div style={s.grid} />

      {/* Floating code snippets */}
      {DEMO_LINES.map((line, i) => (
        <div key={i} style={{
          ...s.codeLine,
          top: `${6 + i * 14}%`,
          left: i % 2 === 0 ? '1%' : 'auto',
          right: i % 2 !== 0 ? '1%' : 'auto',
        }}>
          {line}
        </div>
      ))}

      {/* Card */}
      <div style={s.card} className="slide-up">
        {/* Logo */}
        <div style={s.logoRow}>
          <div style={s.logoIcon}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path d="M8 6L2 12L8 18" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M16 6L22 12L16 18" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M12 4L10 20" stroke="rgba(255,255,255,0.7)" strokeWidth="2" strokeLinecap="round"/>
            </svg>
          </div>
          <div>
            <h1 style={s.logoText}>CodeSync</h1>
            <p style={s.logoSub}>Real-time collaborative editor</p>
          </div>
        </div>

        {/* Username — required */}
        <div style={s.field}>
          <label style={s.label}>
            Display name <span style={{ color: '#ef4444' }}>*</span>
          </label>
          <input
            style={{ ...s.input, ...(nameError ? { borderColor: '#ef4444' } : {}) }}
            placeholder="e.g. Alex Chen"
            value={username}
            onChange={e => { setUsername(e.target.value); if (nameError) setNameError(''); }}
            onKeyDown={e => e.key === 'Enter' && (tab === 'create' ? handleCreate() : handleJoin())}
            onFocus={e => { e.target.style.borderColor = nameError ? '#ef4444' : '#6366f1'; e.target.style.boxShadow = '0 0 0 3px rgba(99,102,241,0.15)'; }}
            onBlur={e =>  { e.target.style.borderColor = nameError ? '#ef4444' : '#e2e8f0'; e.target.style.boxShadow = 'none'; }}
            maxLength={32}
            autoFocus
          />
          {nameError && <p style={{ fontSize: 12, color: '#ef4444', marginTop: 5 }}>{nameError}</p>}
        </div>

        {/* Language Picker */}
        <div style={s.field}>
          <label style={s.label}>Programming language</label>
          <div style={s.langGrid}>
            {LANGUAGES.map(lang => (
              <button
                key={lang.id}
                onClick={() => setLanguage(lang.id)}
                style={{
                  ...s.langPill,
                  ...(language === lang.id ? s.langPillActive : {}),
                }}
                onMouseEnter={e => { if (language !== lang.id) { e.currentTarget.style.borderColor = '#a5b4fc'; e.currentTarget.style.color = '#6366f1'; } }}
                onMouseLeave={e => { if (language !== lang.id) { e.currentTarget.style.borderColor = '#e2e8f0'; e.currentTarget.style.color = '#475569'; } }}
              >
                {lang.label}
              </button>
            ))}
          </div>
        </div>

        {/* Theme Picker */}
        <div style={s.field}>
          <label style={s.label}>Editor theme</label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
            {THEMES.map(t => {
              const isActive = theme === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setTheme(t.id)}
                  style={{
                    padding: '4px 10px',
                    border: `1.5px solid ${isActive ? '#6366f1' : '#e2e8f0'}`,
                    borderRadius: 20,
                    fontSize: 12, fontWeight: isActive ? 600 : 500,
                    color: isActive ? '#6366f1' : '#475569',
                    background: isActive ? '#e0e7ff' : '#fff',
                    cursor: 'pointer', transition: 'all 150ms',
                    fontFamily: 'inherit', whiteSpace: 'nowrap',
                    display: 'flex', alignItems: 'center', gap: 5,
                  }}
                  onMouseEnter={e => { if (!isActive) { e.currentTarget.style.borderColor = '#a5b4fc'; e.currentTarget.style.color = '#6366f1'; } }}
                  onMouseLeave={e => { if (!isActive) { e.currentTarget.style.borderColor = '#e2e8f0'; e.currentTarget.style.color = '#475569'; } }}
                >
                  <span style={{
                    width: 8, height: 8, borderRadius: '50%',
                    background: t.isDark ? '#3c3c3c' : '#e2e8f0',
                    border: `1px solid ${t.isDark ? '#666' : '#cbd5e1'}`,
                    flexShrink: 0,
                  }} />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Tabs */}
        <div style={s.tabs}>
          {['create', 'join'].map(t => (
            <button key={t} onClick={() => { setTab(t); setError(''); }}
              style={{ ...s.tab, ...(tab === t ? s.tabActive : {}) }}>
              {t === 'create' ? '+ New Room' : '→ Join Room'}
            </button>
          ))}
        </div>

        {tab === 'create' && (
          <div className="fade-in">
            <p style={s.hint}>Creates a private room with a shareable link.</p>
            <button style={{ ...s.btnPrimary, ...(isLoading ? s.btnDisabled : {}) }}
              onClick={handleCreate} disabled={isLoading}
              onMouseEnter={e => { if (!isLoading) { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 8px 24px rgba(99,102,241,0.35)'; }}}
              onMouseLeave={e => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = '0 4px 14px rgba(99,102,241,0.25)'; }}>
              {isLoading ? <span style={s.spinner} /> : null}
              {isLoading ? 'Creating room…' : 'Create New Room'}
            </button>
          </div>
        )}

        {tab === 'join' && (
          <div className="fade-in">
            <div style={s.field}>
              <label style={s.label}>Room ID</label>
              <input
                style={{ ...s.input, ...(error ? { borderColor: '#ef4444' } : {}) }}
                placeholder="Paste room ID or link"
                value={roomInput}
                onChange={e => { setRoomInput(e.target.value); setError(''); }}
                onKeyDown={e => e.key === 'Enter' && handleJoin()}
                onFocus={e => { e.target.style.borderColor = error ? '#ef4444' : '#6366f1'; e.target.style.boxShadow = '0 0 0 3px rgba(99,102,241,0.15)'; }}
                onBlur={e =>  { e.target.style.borderColor = error ? '#ef4444' : '#e2e8f0'; e.target.style.boxShadow = 'none'; }}
              />
              {error && <p style={{ fontSize: 12, color: '#ef4444', marginTop: 5 }}>{error}</p>}
            </div>
            <button style={{ ...s.btnPrimary, ...(isLoading ? s.btnDisabled : {}) }}
              onClick={handleJoin} disabled={isLoading}
              onMouseEnter={e => { if (!isLoading) { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 8px 24px rgba(99,102,241,0.35)'; }}}
              onMouseLeave={e => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = '0 4px 14px rgba(99,102,241,0.25)'; }}>
              {isLoading ? <span style={s.spinner} /> : null}
              {isLoading ? 'Joining…' : 'Join Room'}
            </button>
          </div>
        )}

        {/* Feature pills */}
        <div style={s.pills}>
          {['CRDT Sync', 'Multi-cursor', '40 Languages', 'Redis Scaling', '8 Themes'].map(f => (
            <span key={f} style={s.pill}>{f}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

const s = {
  page: {
    minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
    background: 'linear-gradient(135deg, #f0f4ff 0%, #fafafa 50%, #f5f0ff 100%)',
    position: 'relative', overflow: 'hidden', padding: '24px',
  },
  blob1: { position: 'absolute', top: '-10%', left: '-5%', width: 500, height: 500, borderRadius: '50%', background: 'radial-gradient(circle, rgba(99,102,241,0.12) 0%, transparent 70%)', animation: 'blobFloat1 12s ease-in-out infinite', pointerEvents: 'none' },
  blob2: { position: 'absolute', bottom: '-15%', right: '-5%', width: 600, height: 600, borderRadius: '50%', background: 'radial-gradient(circle, rgba(139,92,246,0.1) 0%, transparent 70%)', animation: 'blobFloat2 15s ease-in-out infinite', pointerEvents: 'none' },
  blob3: { position: 'absolute', top: '40%', left: '60%', width: 300, height: 300, borderRadius: '50%', background: 'radial-gradient(circle, rgba(6,182,212,0.08) 0%, transparent 70%)', animation: 'blobFloat3 10s ease-in-out infinite', pointerEvents: 'none' },
  grid: { position: 'absolute', inset: 0, pointerEvents: 'none', backgroundImage: 'linear-gradient(rgba(99,102,241,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(99,102,241,0.04) 1px, transparent 1px)', backgroundSize: '40px 40px' },
  codeLine: { position: 'absolute', fontFamily: '"Fira Code", monospace', fontSize: 12, color: 'rgba(99,102,241,0.1)', whiteSpace: 'nowrap', pointerEvents: 'none', userSelect: 'none' },
  card: {
    background: 'rgba(255,255,255,0.92)', backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)',
    border: '1px solid rgba(255,255,255,0.9)', borderRadius: 24,
    boxShadow: '0 24px 64px rgba(99,102,241,0.1), 0 1px 0 rgba(255,255,255,0.8) inset',
    padding: '36px', width: '100%', maxWidth: 520, position: 'relative', zIndex: 1,
  },
  logoRow: { display: 'flex', alignItems: 'center', gap: 14, marginBottom: 24 },
  logoIcon: { width: 48, height: 48, borderRadius: 12, background: 'linear-gradient(135deg, #6366f1, #8b5cf6)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 12px rgba(99,102,241,0.3)', flexShrink: 0 },
  logoText: { fontSize: 22, fontWeight: 700, color: '#0f172a', lineHeight: 1.2 },
  logoSub: { fontSize: 13, color: '#94a3b8', marginTop: 2 },
  field: { marginBottom: 16 },
  label: { display: 'block', fontSize: 13, fontWeight: 500, color: '#475569', marginBottom: 6 },
  input: { width: '100%', padding: '10px 14px', border: '1.5px solid #e2e8f0', borderRadius: 10, fontSize: 15, color: '#0f172a', background: '#fff', outline: 'none', transition: 'border-color 200ms, box-shadow 200ms', fontFamily: 'inherit' },
  langGrid: { display: 'flex', flexWrap: 'wrap', gap: 5, maxHeight: 148, overflowY: 'auto', padding: '4px 0' },
  langPill: { padding: '4px 10px', border: '1.5px solid #e2e8f0', borderRadius: 20, fontSize: 12, fontWeight: 500, color: '#475569', background: '#fff', cursor: 'pointer', transition: 'all 150ms', fontFamily: 'inherit', whiteSpace: 'nowrap' },
  langPillActive: { borderColor: '#6366f1', background: '#e0e7ff', color: '#6366f1', fontWeight: 600 },
  tabs: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, background: '#f1f5f9', borderRadius: 10, padding: 4, marginBottom: 16 },
  tab: { padding: '8px 12px', border: 'none', background: 'transparent', borderRadius: 7, fontSize: 13, fontWeight: 500, color: '#475569', cursor: 'pointer', transition: 'all 200ms', fontFamily: 'inherit' },
  tabActive: { background: 'white', color: '#6366f1', boxShadow: '0 1px 3px rgba(0,0,0,0.06)' },
  hint: { fontSize: 13, color: '#94a3b8', marginBottom: 14, lineHeight: 1.5 },
  btnPrimary: { width: '100%', padding: '12px', border: 'none', background: 'linear-gradient(135deg, #6366f1, #8b5cf6)', color: 'white', borderRadius: 10, fontSize: 15, fontWeight: 600, cursor: 'pointer', transition: 'all 200ms', boxShadow: '0 4px 14px rgba(99,102,241,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontFamily: 'inherit' },
  btnDisabled: { opacity: 0.7, cursor: 'not-allowed' },
  spinner: { width: 16, height: 16, border: '2px solid rgba(255,255,255,0.3)', borderTopColor: 'white', borderRadius: '50%', display: 'inline-block', animation: 'spin 0.7s linear infinite' },
  pills: { display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 20, paddingTop: 16, borderTop: '1px solid #e2e8f0' },
  pill: { fontSize: 11, fontWeight: 500, padding: '3px 10px', background: '#e0e7ff', color: '#6366f1', borderRadius: 20, letterSpacing: '0.02em' },
};
