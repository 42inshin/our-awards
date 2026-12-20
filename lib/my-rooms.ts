export type SavedRoom = {
  id: string;
  scope: string;
  title: string;
  name: string;
  host: boolean;
  visited: number;
};
const key = "oa-my-rooms-v1";
export function savedRooms(): SavedRoom[] {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}
export function saveRoom(room: SavedRoom) {
  const list = savedRooms().filter(
    (item) => item.id !== room.id || item.scope !== room.scope,
  );
  localStorage.setItem(key, JSON.stringify([room, ...list]));
}
export function openSavedRoom(room: SavedRoom) {
  sessionStorage.setItem("seat-" + room.id, room.scope);
  location.assign("/?room=" + room.id);
}
