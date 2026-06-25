import { useState, useEffect } from 'react';

export function useAwareness(provider) {
  const [users, setUsers] = useState([]);

  useEffect(() => {
    if (!provider?.awareness) return;

    const update = () => {
      const states = [];
      provider.awareness.getStates().forEach((state, clientId) => {
        if (clientId !== provider.awareness.clientID && state.user) {
          states.push({
            clientId,
            name: state.user.name || 'Anonymous',
            color: state.user.color || '#6366f1',
          });
        }
      });
      setUsers(states);
    };

    provider.awareness.on('change', update);
    update();

    return () => provider.awareness.off('change', update);
  }, [provider]);

  return users;
}
