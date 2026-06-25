import { useState, useRef } from 'react';
import { getRoomUrl } from '../utils/roomUtils';
import { LANGUAGES, THEMES } from '../utils/constants';
import { UserPresence } from './UserPresence';

export function Toolbar({
  roomId, language, theme, onThemeChange,
  workspaceName, isHost, onRenameWorkspace,
  onExport, onImport, isDark,
  provider, myUsername, myColor, hostClientId,
  onKickUser, onTransferHost,
}) {
  const [copied, setCopied]           = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameVal, setNameVal]         = useState(workspaceName || 'Untitled');
  const importRef                     = useRef(null);

  const langInfo = LANGUAGES.find(l => l.id === language);
  const langExt  = langInfo?.ext ?? 'txt';

  const acceptMap = {
    cpp: '.cpp,.cc,.cxx,.h,.hpp',
    c:   '.c,.h',
    javascript: '.js,.mjs,.cjs',
    typescript: '.ts,.tsx',
  };
  const fileAccept = acceptMap[language] ?? (langExt !== 'Dockerfile' ? `.${langExt}` : undefined);

  if (!editingName && nameVal !== (workspaceName || 'Untitled')) {
    setNameVal(workspaceName || 'Untitled');
  }

  const commitName = () => {
    const trimmed = nameVal.trim() || 'Untitled';
    setNameVal(trimmed);
    onRenameWorkspace(trimmed);
    setEditingName(false);
  };

  const copyLink = () => {
    navigator.clipboard.writeText(getRoomUrl(roomId, language)).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }).catch(() => {});
  };

  const c = isDark ? dark : light;

  return (
    <div style={{ ...s.bar, background: c.bg, borderBottom: `1px solid ${c.border}` }}>

      {/* LEFT: logo + export + import */}
      <div style={s.left}>
        <div style={s.logoIcon}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
            <path d="M8 6L2 12L8 18" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M16 6L22 12L16 18" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </div>
        <span style={{ ...s.brandText, color: c.text }}>CodeSync</span>
        <div style={{ width: 1, height: 16, background: c.border, margin: '0 8px' }} />
        <Btn onClick={onExport} title="Export code" c={c}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
            <path d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1M16 8l-4-4-4 4M12 4v12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          Export
        </Btn>
        <input
          type="file"
          ref={importRef}
          style={{ display: 'none' }}
          accept={fileAccept}
          onChange={e => { onImport(e.target.files[0]); e.target.value = ''; }}
        />
        <Btn onClick={() => importRef.current?.click()} title={`Import ${langExt} file`} c={c}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
            <path d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1M8 12l4 4m0 0l4-4m-4 4V4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          Import
        </Btn>
      </div>

      {/* CENTER: workspace filename + user presence */}
      <div style={s.center}>
        {/* Filename */}
        {editingName && isHost ? (
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <input
              value={nameVal}
              autoFocus
              onChange={e => setNameVal(e.target.value)}
              onBlur={commitName}
              onKeyDown={e => {
                if (e.key === 'Enter') commitName();
                if (e.key === 'Escape') { setNameVal(workspaceName || 'Untitled'); setEditingName(false); }
              }}
              maxLength={30}
              style={{
                fontSize: 14, fontWeight: 600, border: 'none',
                borderBottom: '2px solid #6366f1',
                background: 'transparent', color: c.text, outline: 'none',
                minWidth: 40, width: `${Math.max(nameVal.length + 1, 4) * 9}px`,
                fontFamily: '"Fira Code", monospace', textAlign: 'right',
                padding: '0 2px',
              }}
            />
            <span style={{ fontSize: 14, fontWeight: 600, color: c.muted, fontFamily: '"Fira Code", monospace' }}>
              .{langExt}
            </span>
          </div>
        ) : (
          <div
            onClick={() => isHost && setEditingName(true)}
            title={isHost ? 'Click to rename workspace' : `${nameVal}.${langExt}`}
            style={{ display: 'flex', alignItems: 'center', cursor: isHost ? 'text' : 'default' }}
          >
            <span style={{ fontSize: 14, fontWeight: 600, color: c.text, fontFamily: '"Fira Code", monospace' }}>
              {nameVal}
            </span>
            <span style={{ fontSize: 14, fontWeight: 500, color: c.muted, fontFamily: '"Fira Code", monospace' }}>
              .{langExt}
            </span>
            {isHost && (
              <span style={{ fontSize: 10, color: c.muted, marginLeft: 6, opacity: 0.5, fontFamily: 'sans-serif' }}>✎</span>
            )}
          </div>
        )}

        {/* Thin divider */}
        <div style={{ width: 1, height: 18, background: c.border, margin: '0 10px', flexShrink: 0 }} />

        {/* User presence (avatars + count + popover) */}
        <UserPresence
          provider={provider}
          myUsername={myUsername}
          myColor={myColor}
          isHost={isHost}
          hostClientId={hostClientId}
          onKickUser={onKickUser}
          onTransferHost={onTransferHost}
          isDark={isDark}
        />
      </div>

      {/* RIGHT: theme + share */}
      <div style={s.right}>
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <select
            value={theme}
            onChange={e => onThemeChange(e.target.value)}
            style={{ ...s.select, background: c.bg, color: c.text, borderColor: c.border }}
          >
            {THEMES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
          <svg style={{ position: 'absolute', right: 6, pointerEvents: 'none', color: c.muted }} width="11" height="11" viewBox="0 0 24 24" fill="none">
            <path d="M6 9L12 15L18 9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </div>

        <Btn onClick={copyLink} title="Copy shareable link" active={copied} c={c}>
          {copied
            ? <svg width="13" height="13" viewBox="0 0 24 24" fill="none"><path d="M20 6L9 17L4 12" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
            : <svg width="13" height="13" viewBox="0 0 24 24" fill="none"><path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
          }
          {copied ? 'Copied!' : 'Share'}
        </Btn>
      </div>
    </div>
  );
}

function Btn({ onClick, title, children, active, c }) {
  const [hov, setHov] = useState(false);
  return (
    <button
      onClick={onClick} title={title}
      onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{
        display: 'flex', alignItems: 'center', gap: 5, padding: '4px 9px',
        border: `1px solid ${active ? '#6366f1' : hov ? c.border : c.borderFaint}`,
        borderRadius: 6,
        background: active ? 'rgba(99,102,241,0.15)' : hov ? c.hover : 'transparent',
        color: active ? '#6366f1' : c.text,
        cursor: 'pointer', fontSize: 12, fontWeight: 500,
        transition: 'all 150ms', fontFamily: 'inherit',
      }}
    >
      {children}
    </button>
  );
}

const s = {
  bar: {
    height: 46, borderBottom: '1px solid', display: 'grid',
    gridTemplateColumns: '1fr auto 1fr',
    alignItems: 'center', padding: '0 14px',
    flexShrink: 0, transition: 'background 300ms',
  },
  left:  { display: 'flex', alignItems: 'center', gap: 7 },
  center: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0 },
  right:  { display: 'flex', alignItems: 'center', gap: 7, justifyContent: 'flex-end' },
  logoIcon: { width: 26, height: 26, borderRadius: 6, background: 'linear-gradient(135deg,#6366f1,#8b5cf6)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  brandText: { fontSize: 14, fontWeight: 700, flexShrink: 0 },
  select: { appearance: 'none', padding: '4px 24px 4px 9px', border: '1px solid', borderRadius: 6, fontSize: 12, fontWeight: 500, cursor: 'pointer', outline: 'none', fontFamily: 'inherit' },
};

const dark  = { bg: '#252526', border: '#3c3c3c', borderFaint: '#333', text: '#cccccc', muted: '#666', hover: 'rgba(255,255,255,0.06)' };
const light = { bg: '#f3f3f3', border: '#e5e5e5', borderFaint: '#ddd', text: '#333333', muted: '#999', hover: 'rgba(0,0,0,0.05)' };
