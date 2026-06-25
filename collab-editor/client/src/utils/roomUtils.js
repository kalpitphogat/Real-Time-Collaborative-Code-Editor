import { nanoid } from 'nanoid';

export function generateRoomId() {
  return nanoid(8);
}

export function getRoomUrl(roomId, language) {
  const url = new URL(window.location.href);
  url.searchParams.set('room', roomId);
  if (language) url.searchParams.set('lang', language);
  return url.toString();
}

export function getRoomFromUrl() {
  return new URLSearchParams(window.location.search).get('room');
}

export function setRoomInUrl(roomId, language) {
  const url = new URL(window.location.href);
  url.searchParams.set('room', roomId);
  if (language) url.searchParams.set('lang', language);
  window.history.replaceState({}, '', url.toString());
}

export function clearRoomFromUrl() {
  const url = new URL(window.location.href);
  url.searchParams.delete('room');
  url.searchParams.delete('lang');
  window.history.replaceState({}, '', url.toString());
}
