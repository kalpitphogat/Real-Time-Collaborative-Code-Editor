const rooms = new Map();
let totalConnections = 0;

export const RoomManager = {
  join(roomName) {
    if (!rooms.has(roomName)) {
      rooms.set(roomName, { clients: new Set(), created: Date.now() });
    }
    const id = ++totalConnections;
    rooms.get(roomName).clients.add(id);
    return id;
  },

  leave(roomName, id) {
    if (!rooms.has(roomName)) return;
    const room = rooms.get(roomName);
    room.clients.delete(id);
    if (room.clients.size === 0) rooms.delete(roomName);
  },

  count() { return rooms.size; },

  getClients(roomName) {
    return rooms.get(roomName)?.clients.size ?? 0;
  },

  getStats() {
    const stats = {};
    for (const [name, room] of rooms.entries()) {
      stats[name] = { clients: room.clients.size, created: room.created };
    }
    return stats;
  },
};
