import * as Y from 'yjs';

const DOC_TTL = 60 * 60 * 24 * 7; // 7 days

export async function persistDoc(redis, roomName, ydoc) {
  try {
    const update = Y.encodeStateAsUpdate(ydoc);
    await redis.set(
      `doc:${roomName}`,
      Buffer.from(update).toString('base64'),
      { EX: DOC_TTL }
    );
  } catch (err) {
    console.error(`[persist] Failed for room ${roomName}:`, err.message);
  }
}

export async function loadDoc(redis, roomName, ydoc) {
  try {
    const stored = await redis.get(`doc:${roomName}`);
    if (stored) {
      const update = Buffer.from(stored, 'base64');
      Y.applyUpdate(ydoc, update);
      console.log(`[persist] Loaded doc for room: ${roomName}`);
    }
  } catch (err) {
    console.error(`[persist] Failed to load room ${roomName}:`, err.message);
  }
}
