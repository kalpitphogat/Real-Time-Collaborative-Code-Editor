import { useState, useEffect } from 'react';
import { RoomJoin } from './components/RoomJoin';
import { Editor } from './components/Editor';
import { setRoomInUrl, clearRoomFromUrl } from './utils/roomUtils';

export default function App() {
  const [session, setSession] = useState(null);
  // Pre-fill values from URL params (shared link)
  const [prefillRoom, setPrefillRoom] = useState(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roomId = params.get('room');
    if (roomId) {
      setPrefillRoom({ roomId, lang: params.get('lang') || 'javascript' });
    }
  }, []);

  const handleJoin = (roomId, username, language, theme, isCreator) => {
    setRoomInUrl(roomId, language);
    setSession({
      roomId,
      username,
      language: language || 'javascript',
      theme: theme || 'vs-dark',
      isCreator: !!isCreator,
    });
  };

  const handleLeave = () => {
    clearRoomFromUrl();
    setSession(null);
    setPrefillRoom(null);
  };

  if (session) {
    return (
      <Editor
        roomId={session.roomId}
        username={session.username}
        language={session.language}
        initTheme={session.theme}
        isCreator={session.isCreator}
        onLeave={handleLeave}
      />
    );
  }

  return <RoomJoin onJoin={handleJoin} prefillRoom={prefillRoom} />;
}
