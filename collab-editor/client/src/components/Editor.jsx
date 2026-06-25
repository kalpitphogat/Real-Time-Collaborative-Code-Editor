import { useEffect, useRef, useState, useCallback } from 'react';
import MonacoEditor from '@monaco-editor/react';
import { useCollabDoc } from '../hooks/useCollabDoc';
import { useAwareness } from '../hooks/useAwareness';
import { Toolbar } from './Toolbar';
import { StatusBar } from './StatusBar';
import { LeaveDialog } from './LeaveDialog';
import { LANGUAGES, THEMES } from '../utils/constants';

// Languages Monaco can actually validate (has built-in language services)
const VALIDATABLE_LANGS = new Set([
  'javascript', 'typescript', 'json', 'html', 'css', 'scss', 'less',
]);

// ── Custom Monaco theme definitions ────────────────────────────────────────────
function beforeMonacoMount(monaco) {
  // Enable strict JS checking (same engine as TypeScript)
  monaco.languages.typescript.javascriptDefaults.setDiagnosticsOptions({
    noSemanticValidation: false,
    noSyntaxValidation: false,
    noSuggestionDiagnostics: false,
  });
  monaco.languages.typescript.javascriptDefaults.setCompilerOptions({
    allowJs: true,
    checkJs: true,
    strict: false,
    target: monaco.languages.typescript.ScriptTarget.ES2020,
    module: monaco.languages.typescript.ModuleKind.ESNext,
  });
  // Same for TypeScript
  monaco.languages.typescript.typescriptDefaults.setDiagnosticsOptions({
    noSemanticValidation: false,
    noSyntaxValidation: false,
  });

  monaco.editor.defineTheme('monokai', {
    base: 'vs-dark', inherit: true,
    rules: [
      { token: '',         foreground: 'F8F8F2', background: '272822' },
      { token: 'comment',  foreground: '75715E' },
      { token: 'string',   foreground: 'E6DB74' },
      { token: 'keyword',  foreground: 'F92672' },
      { token: 'number',   foreground: 'AE81FF' },
      { token: 'type',     foreground: '66D9EF' },
      { token: 'function', foreground: 'A6E22E' },
      { token: 'operator', foreground: 'F92672' },
    ],
    colors: { 'editor.background': '#272822', 'editor.foreground': '#F8F8F2', 'editor.lineHighlightBackground': '#3E3D32', 'editorLineNumber.foreground': '#75715E', 'editor.selectionBackground': '#49483E', 'editorCursor.foreground': '#F8F8F0' },
  });
  monaco.editor.defineTheme('dracula', {
    base: 'vs-dark', inherit: true,
    rules: [
      { token: '',         foreground: 'F8F8F2', background: '282A36' },
      { token: 'comment',  foreground: '6272A4' },
      { token: 'string',   foreground: 'F1FA8C' },
      { token: 'keyword',  foreground: 'FF79C6' },
      { token: 'number',   foreground: 'BD93F9' },
      { token: 'function', foreground: '50FA7B' },
      { token: 'type',     foreground: '8BE9FD' },
    ],
    colors: { 'editor.background': '#282A36', 'editor.foreground': '#F8F8F2', 'editor.lineHighlightBackground': '#44475A', 'editorLineNumber.foreground': '#6272A4', 'editor.selectionBackground': '#44475A', 'editorCursor.foreground': '#F8F8F2' },
  });
  monaco.editor.defineTheme('nord', {
    base: 'vs-dark', inherit: true,
    rules: [
      { token: '',         foreground: 'D8DEE9', background: '2E3440' },
      { token: 'comment',  foreground: '4C566A' },
      { token: 'string',   foreground: 'A3BE8C' },
      { token: 'keyword',  foreground: '81A1C1' },
      { token: 'number',   foreground: 'B48EAD' },
      { token: 'function', foreground: '88C0D0' },
      { token: 'type',     foreground: '8FBCBB' },
    ],
    colors: { 'editor.background': '#2E3440', 'editor.foreground': '#D8DEE9', 'editor.lineHighlightBackground': '#3B4252', 'editorLineNumber.foreground': '#4C566A', 'editor.selectionBackground': '#4C566A', 'editorCursor.foreground': '#D8DEE9' },
  });
  monaco.editor.defineTheme('github-light', {
    base: 'vs', inherit: true,
    rules: [
      { token: '',         foreground: '24292E', background: 'FFFFFF' },
      { token: 'comment',  foreground: '6A737D' },
      { token: 'string',   foreground: '032F62' },
      { token: 'keyword',  foreground: 'D73A49' },
      { token: 'number',   foreground: '005CC5' },
      { token: 'function', foreground: '6F42C1' },
      { token: 'type',     foreground: '005CC5' },
    ],
    colors: { 'editor.background': '#FFFFFF', 'editor.foreground': '#24292E', 'editor.lineHighlightBackground': '#F1F8FF', 'editorLineNumber.foreground': '#BABBBC', 'editor.selectionBackground': '#C8C8FA' },
  });
  monaco.editor.defineTheme('solarized-dark', {
    base: 'vs-dark', inherit: true,
    rules: [
      { token: '',         foreground: '839496', background: '002B36' },
      { token: 'comment',  foreground: '586E75' },
      { token: 'string',   foreground: '2AA198' },
      { token: 'keyword',  foreground: '859900' },
      { token: 'number',   foreground: 'D33682' },
      { token: 'function', foreground: '268BD2' },
      { token: 'type',     foreground: 'CB4B16' },
    ],
    colors: { 'editor.background': '#002B36', 'editor.foreground': '#839496', 'editor.lineHighlightBackground': '#073642', 'editorLineNumber.foreground': '#586E75', 'editor.selectionBackground': '#073642' },
  });
}

const MONACO_OPTIONS = {
  fontSize: 14,
  fontFamily: '"Fira Code", "Cascadia Code", "JetBrains Mono", Menlo, monospace',
  fontLigatures: true,
  lineHeight: 22,
  minimap: { enabled: true, scale: 1 },
  scrollBeyondLastLine: false,
  automaticLayout: true,
  padding: { top: 16, bottom: 16 },
  renderLineHighlight: 'gutter',
  smoothScrolling: true,
  cursorBlinking: 'smooth',
  cursorSmoothCaretAnimation: 'on',
  scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8 },
  overviewRulerBorder: false,
  renderWhitespace: 'selection',
  bracketPairColorization: { enabled: true },
  guides: { bracketPairs: true, indentation: true },
  suggest: { preview: true },
  wordWrap: 'off',
  tabSize: 2,
};

export function Editor({ roomId, username, language: initLang, initTheme, isCreator, onLeave }) {
  const [theme, setTheme]                 = useState(initTheme || 'vs-dark');
  const [charCount, setCharCount]         = useState(0);
  const [errorCount, setErrorCount]       = useState(0);
  const [workspaceName, setWorkspaceName] = useState('Untitled');
  const [monacoEditor, setMonacoEditor]   = useState(null);
  const [importError, setImportError]     = useState(null);
  const [showKickedMsg, setShowKickedMsg] = useState(false);
  const [showLeaveDialog, setShowLeaveDialog] = useState(false);
  const bindingRef = useRef(null);
  const monacoRef  = useRef(null);

  const {
    yText, provider, isConnected, latency,
    isHost, kickedOut, kickUser, transferHost, syncedLanguage, ydoc,
  } = useCollabDoc(roomId, username, isCreator, initLang);

  // Awareness for the leave dialog (need list of other users for host-transfer selector)
  const otherUsers = useAwareness(provider);

  // Effective language: Y.js meta is source of truth after sync
  const effectiveLang = syncedLanguage || initLang;

  // ── Update Monaco model language when syncedLanguage arrives ─────────────────
  useEffect(() => {
    if (!syncedLanguage || !monacoEditor || !monacoRef.current) return;
    const model = monacoEditor.getModel();
    if (model) monacoRef.current.editor.setModelLanguage(model, syncedLanguage);
  }, [syncedLanguage, monacoEditor]);

  // ── Kicked out handler ────────────────────────────────────────────────────────
  useEffect(() => {
    if (kickedOut) {
      setShowKickedMsg(true);
      setTimeout(() => onLeave(), 2800);
    }
  }, [kickedOut]);

  // ── Workspace name via Y.js meta map ─────────────────────────────────────────
  useEffect(() => {
    if (!ydoc) return;
    const meta = ydoc.getMap('meta');
    const update = () => setWorkspaceName(meta.get('name') || 'Untitled');
    meta.observe(update);
    update();
    return () => meta.unobserve(update);
  }, [ydoc]);

  const handleRenameWorkspace = useCallback((name) => {
    if (!ydoc || !isHost) return;
    ydoc.getMap('meta').set('name', name);
  }, [ydoc, isHost]);

  // ── Char count via yText observation ─────────────────────────────────────────
  useEffect(() => {
    if (!yText) return;
    const handler = () => setCharCount(yText.length);
    yText.observe(handler);
    handler();
    return () => yText.unobserve(handler);
  }, [yText]);

  // ── MonacoBinding: wait for editor + yText + provider ────────────────────────
  useEffect(() => {
    if (!monacoEditor || !yText || !provider) return;
    let binding;
    import('y-monaco').then(({ MonacoBinding }) => {
      if (bindingRef.current) { try { bindingRef.current.destroy(); } catch {} }
      binding = new MonacoBinding(
        yText,
        monacoEditor.getModel(),
        new Set([monacoEditor]),
        provider.awareness
      );
      bindingRef.current = binding;
    });
    return () => { if (binding) { try { binding.destroy(); } catch {} } bindingRef.current = null; };
  }, [monacoEditor, yText, provider]);

  // ── Theme change ─────────────────────────────────────────────────────────────
  const handleThemeChange = useCallback((newTheme) => {
    setTheme(newTheme);
    monacoRef.current?.editor.setTheme(newTheme);
  }, []);

  // ── Editor mount: register error tracking ────────────────────────────────────
  const handleEditorMount = (editor, monaco) => {
    monacoRef.current = monaco;
    setMonacoEditor(editor);
    monaco.editor.setTheme(theme);

    const updateErrors = () => {
      const model = editor.getModel();
      if (!model) return;
      const markers = monaco.editor.getModelMarkers({ resource: model.uri });
      setErrorCount(markers.filter(m => m.severity === monaco.MarkerSeverity.Error).length);
    };

    monaco.editor.onDidChangeMarkers(updateErrors);
    updateErrors();
  };

  // ── Export ───────────────────────────────────────────────────────────────────
  const handleExport = useCallback(() => {
    if (!yText) return;
    const langInfo = LANGUAGES.find(l => l.id === effectiveLang);
    const ext = langInfo?.ext ?? 'txt';
    const safeName = (workspaceName || 'code').replace(/\s+/g, '_');
    const filename = ext === 'Dockerfile' ? 'Dockerfile' : `${safeName}.${ext}`;
    const blob = new Blob([yText.toString()], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.click();
    URL.revokeObjectURL(url);
  }, [yText, effectiveLang, workspaceName]);

  // ── Import with language restriction ─────────────────────────────────────────
  const handleImport = useCallback((file) => {
    if (!file || !yText) return;

    const langInfo = LANGUAGES.find(l => l.id === effectiveLang);
    if (langInfo?.ext && langInfo.ext !== 'Dockerfile') {
      const allowed = getAllowedExts(effectiveLang);
      const fileExt = file.name.includes('.') ? file.name.split('.').pop().toLowerCase() : '';
      if (!allowed.includes(fileExt)) {
        setImportError(`Only ${allowed.map(e => `.${e}`).join(', ')} files can be imported in this workspace`);
        setTimeout(() => setImportError(null), 4000);
        return;
      }
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      yText.doc.transact(() => {
        yText.delete(0, yText.length);
        yText.insert(0, e.target.result);
      });
    };
    reader.readAsText(file);
  }, [yText, effectiveLang]);

  // ── Leave dialog handlers ─────────────────────────────────────────────────────
  const handleLeaveRequest = () => setShowLeaveDialog(true);

  const handleLeaveConfirm = useCallback((transferTargetId) => {
    setShowLeaveDialog(false);
    if (transferTargetId) {
      transferHost(transferTargetId);
      setTimeout(() => onLeave(), 400);
    } else {
      onLeave();
    }
  }, [transferHost, onLeave]);

  const isDark       = THEMES.find(t => t.id === theme)?.isDark ?? true;
  const chromeBg     = isDark ? '#252526' : '#f3f3f3';
  const myColor      = provider?.awareness?.getLocalState()?.user?.color;
  const hostClientId = ydoc?.getMap('meta')?.get('hostClientId');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden', background: chromeBg }}>

      {/* ── Kicked overlay ── */}
      {showKickedMsg && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,0.88)', backdropFilter: 'blur(10px)', display: 'flex', alignItems: 'center', justifyContent: 'center', animation: 'fadeIn 300ms both' }}>
          <div style={{ background: isDark ? '#1e1e1e' : '#fff', border: '1.5px solid #ef4444', borderRadius: 20, padding: '48px 56px', textAlign: 'center', maxWidth: 380, boxShadow: '0 0 60px rgba(239,68,68,0.25)' }}>
            <div style={{ fontSize: 52, marginBottom: 16 }}>🚫</div>
            <h2 style={{ color: '#f87171', fontSize: 22, fontWeight: 700, marginBottom: 8 }}>You've been removed</h2>
            <p style={{ color: isDark ? '#888' : '#64748b', fontSize: 14, lineHeight: 1.6, marginBottom: 16 }}>
              The host has removed you from this room.
            </p>
            <div style={{ fontSize: 12, color: isDark ? '#555' : '#94a3b8' }}>Redirecting you now…</div>
          </div>
        </div>
      )}

      {/* ── Import error toast ── */}
      {importError && (
        <div style={{ position: 'fixed', top: 60, left: '50%', transform: 'translateX(-50%)', zIndex: 200, background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: 10, padding: '10px 18px', boxShadow: '0 4px 20px rgba(239,68,68,0.2)', display: 'flex', alignItems: 'center', gap: 8, animation: 'slideUp 200ms both' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" style={{ color: '#ef4444', flexShrink: 0 }}>
            <path d="M12 9v4M12 17h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          <span style={{ fontSize: 13, color: '#991b1b', fontWeight: 500 }}>{importError}</span>
        </div>
      )}

      {/* ── Leave dialog ── */}
      {showLeaveDialog && (
        <LeaveDialog
          isHost={isHost}
          otherUsers={otherUsers}
          onExport={() => { handleExport(); }}
          onLeave={handleLeaveConfirm}
          onCancel={() => setShowLeaveDialog(false)}
          isDark={isDark}
        />
      )}

      <Toolbar
        roomId={roomId}
        language={effectiveLang}
        theme={theme}
        onThemeChange={handleThemeChange}
        workspaceName={workspaceName}
        isHost={isHost}
        onRenameWorkspace={handleRenameWorkspace}
        onExport={handleExport}
        onImport={handleImport}
        isDark={isDark}
        provider={provider}
        myUsername={username}
        myColor={myColor}
        hostClientId={hostClientId}
        onKickUser={kickUser}
        onTransferHost={transferHost}
      />

      {/* Monaco editor */}
      <div style={{ flex: 1, overflow: 'hidden', position: 'relative' }}>
        {!yText && (
          <div style={{ position: 'absolute', inset: 0, zIndex: 10, background: isDark ? 'rgba(30,30,30,0.95)' : 'rgba(255,255,255,0.95)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, padding: '32px 48px', background: isDark ? '#252526' : '#fff', borderRadius: 16, border: `1px solid ${isDark ? '#3c3c3c' : '#e5e5e5'}`, boxShadow: '0 10px 30px rgba(0,0,0,0.2)' }}>
              <div style={{ width: 36, height: 36, border: `3px solid ${isDark ? '#3c3c3c' : '#e0e7ff'}`, borderTopColor: '#6366f1', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
              <p style={{ fontSize: 14, color: isDark ? '#aaa' : '#64748b', fontWeight: 500 }}>Connecting to room…</p>
            </div>
          </div>
        )}
        <MonacoEditor
          height="100%"
          language={effectiveLang}
          theme={theme}
          beforeMount={beforeMonacoMount}
          onMount={handleEditorMount}
          options={MONACO_OPTIONS}
        />
      </div>

      <StatusBar
        isConnected={isConnected}
        latency={latency}
        roomId={roomId}
        charCount={charCount}
        errorCount={errorCount}
        language={effectiveLang}
        onLeave={handleLeaveRequest}
        isDark={isDark}
      />
    </div>
  );
}

// Returns list of allowed extensions for a given language
function getAllowedExts(langId) {
  const map = {
    javascript:  ['js', 'mjs', 'cjs'],
    typescript:  ['ts', 'tsx'],
    cpp:         ['cpp', 'cc', 'cxx', 'h', 'hpp'],
    c:           ['c', 'h'],
    python:      ['py', 'pyw'],
    java:        ['java'],
    csharp:      ['cs'],
    go:          ['go'],
    rust:        ['rs'],
    ruby:        ['rb'],
    php:         ['php'],
    swift:       ['swift'],
    kotlin:      ['kt', 'kts'],
    scala:       ['scala', 'sc'],
    dart:        ['dart'],
    r:           ['r', 'R'],
    lua:         ['lua'],
    perl:        ['pl', 'pm'],
    sql:         ['sql'],
    html:        ['html', 'htm'],
    css:         ['css'],
    scss:        ['scss'],
    less:        ['less'],
    json:        ['json', 'jsonc'],
    yaml:        ['yaml', 'yml'],
    xml:         ['xml', 'xsl', 'xsd'],
    markdown:    ['md', 'markdown'],
    shell:       ['sh', 'bash', 'zsh'],
    powershell:  ['ps1', 'psm1'],
    graphql:     ['graphql', 'gql'],
    proto:       ['proto'],
    hcl:         ['tf', 'hcl'],
    fsharp:      ['fs', 'fsi'],
    julia:       ['jl'],
    clojure:     ['clj', 'cljs'],
    elixir:      ['ex', 'exs'],
    pgsql:       ['sql'],
    vb:          ['vb'],
    'objective-c': ['m', 'mm', 'h'],
  };
  const lang = LANGUAGES.find(l => l.id === langId);
  return map[langId] ?? (lang?.ext ? [lang.ext] : ['*']);
}
