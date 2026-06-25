import { useEffect, useState, useRef, useCallback } from 'react';
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';

const WS_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:1234';
const HTTP_BASE = import.meta.env.VITE_HTTP_URL || 'http://localhost:1234';

export const USER_COLORS = [
  '#6366f1', '#ef4444', '#22c55e', '#f59e0b',
  '#8b5cf6', '#06b6d4', '#ec4899', '#14b8a6',
  '#f97316', '#84cc16', '#3b82f6', '#a855f7',
];

export function useCollabDoc(roomId, username, isCreator = false, initialLanguage = 'javascript') {
  const [yText, setYText] = useState(null);
  const [provider, setProvider] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [latency, setLatency] = useState(null);
  const [isHost, setIsHost] = useState(false);
  const [kickedOut, setKickedOut] = useState(false);
  const [syncedLanguage, setSyncedLanguage] = useState(null);
  const ydocRef = useRef(null);
  const providerRef = useRef(null);
  const pingRef = useRef(null);
  const mountedRef = useRef(true);
  const isHostRef = useRef(false);
  const displayNameRef = useRef('');

  const measureLatency = useCallback(async () => {
    try {
      const t0 = performance.now();
      await fetch(`${HTTP_BASE}/ping`);
      if (mountedRef.current) setLatency(Math.round(performance.now() - t0));
    } catch {
      if (mountedRef.current) setLatency(null);
    }
  }, []);

  useEffect(() => {
    if (!roomId) return;
    mountedRef.current = true;

    const ydoc = new Y.Doc();
    ydocRef.current = ydoc;

    const text = ydoc.getText('codemirror');
    setYText(text);

    const metaMap = ydoc.getMap('meta');
    const displayName = username || `Guest-${Math.floor(Math.random() * 9999)}`;
    displayNameRef.current = displayName;
    const userColor = USER_COLORS[Math.floor(Math.random() * USER_COLORS.length)];

    const wsProvider = new WebsocketProvider(WS_URL, roomId, ydoc, {
      connect: true,
      resyncInterval: 10000,
    });
    providerRef.current = wsProvider;

    wsProvider.awareness.setLocalStateField('user', {
      name: displayName,
      color: userColor,
    });

    wsProvider.on('sync', (synced) => {
      if (!synced || !mountedRef.current) return;

      // Creator initialises host and language in meta (only if unset)
      if (isCreator) {
        if (!metaMap.get('hostClientId')) {
          metaMap.set('hostClientId', ydoc.clientID);
          metaMap.set('hostName', displayName);
        }
        if (!metaMap.get('language') && initialLanguage) {
          metaMap.set('language', initialLanguage);
        }
      }

      const hostId = metaMap.get('hostClientId');
      const isMe = hostId === ydoc.clientID;
      if (mountedRef.current) { setIsHost(isMe); isHostRef.current = isMe; }

      const lang = metaMap.get('language');
      if (lang && mountedRef.current) setSyncedLanguage(lang);

      measureLatency();
    });

    metaMap.observe(() => {
      if (!mountedRef.current) return;
      const hostId = metaMap.get('hostClientId');
      const isMe = hostId === ydoc.clientID;
      setIsHost(isMe);
      isHostRef.current = isMe;
      const lang = metaMap.get('language');
      if (lang) setSyncedLanguage(lang);
    });

    wsProvider.awareness.on('change', ({ added, updated, removed } = {}) => {
      if (!mountedRef.current) return;

      // Kick detection
      wsProvider.awareness.getStates().forEach((state) => {
        if (state.kickTarget === ydoc.clientID) {
          setKickedOut(true);
        }
      });

      // Host succession: if host left, lowest remaining clientID claims host
      if (removed && removed.length > 0) {
        const hostId = metaMap.get('hostClientId');
        if (hostId != null && removed.includes(Number(hostId))) {
          const remaining = Array.from(wsProvider.awareness.getStates().keys());
          if (remaining.length > 0) {
            const newHostId = Math.min(...remaining);
            if (ydoc.clientID === newHostId) {
              metaMap.set('hostClientId', newHostId);
              metaMap.set('hostName', displayNameRef.current);
            }
          }
        }
      }
    });

    wsProvider.on('status', ({ status }) => {
      if (!mountedRef.current) return;
      setIsConnected(status === 'connected');
      if (status === 'connected') measureLatency();
    });

    setProvider(wsProvider);
    pingRef.current = setInterval(measureLatency, 5000);

    return () => {
      mountedRef.current = false;
      clearInterval(pingRef.current);
      wsProvider.disconnect();
      ydoc.destroy();
      setProvider(null);
      setYText(null);
      setIsConnected(false);
      setIsHost(false);
      isHostRef.current = false;
      setSyncedLanguage(null);
    };
  }, [roomId, username, isCreator, initialLanguage]);

  const kickUser = useCallback((targetClientId) => {
    const p = providerRef.current;
    if (!p) return;
    p.awareness.setLocalStateField('kickTarget', targetClientId);
    setTimeout(() => {
      providerRef.current?.awareness.setLocalStateField('kickTarget', null);
    }, 2000);
  }, []);

  const transferHost = useCallback((targetClientId) => {
    if (!ydocRef.current || !isHostRef.current) return;
    const meta = ydocRef.current.getMap('meta');
    const states = providerRef.current?.awareness.getStates();
    const targetState = states?.get(Number(targetClientId));
    const targetName = targetState?.user?.name || 'Unknown';
    meta.set('hostClientId', Number(targetClientId));
    meta.set('hostName', targetName);
  }, []);

  return {
    yText,
    provider,
    isConnected,
    latency,
    isHost,
    kickedOut,
    kickUser,
    transferHost,
    syncedLanguage,
    ydoc: ydocRef.current,
  };
}
