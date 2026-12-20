export type RoomStatus = "voting" | "waiting" | "live" | "finished";
export type SavedRoom = {
  id: string;
  scope: string;
  title: string;
  name: string;
  host: boolean;
  visited: number;
  status?: RoomStatus;
};
const key = "oa-my-rooms-v1";
const hiddenKey = "oa-hidden-rooms-v1";
function readList<T>(storageKey: string): T[] {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}
const identity = (room: Pick<SavedRoom, "id" | "scope">) =>
  room.id + ":" + room.scope;
export function savedRooms(): SavedRoom[] {
  const hidden = new Set(readList<string>(hiddenKey));
  return readList<SavedRoom>(key).filter((room) => !hidden.has(identity(room)));
}
export function saveRoom(room: SavedRoom, restore = false) {
  if (!restore && readList<string>(hiddenKey).includes(identity(room))) return;
  const list = savedRooms().filter((item) => identity(item) !== identity(room));
  localStorage.setItem(
    hiddenKey,
    JSON.stringify(
      readList<string>(hiddenKey).filter((item) => item !== identity(room)),
    ),
  );
  localStorage.setItem(key, JSON.stringify([room, ...list]));
}
export function hideRoom(room: SavedRoom) {
  localStorage.setItem(
    key,
    JSON.stringify(
      savedRooms().filter((item) => identity(item) !== identity(room)),
    ),
  );
  localStorage.setItem(
    hiddenKey,
    JSON.stringify([
      ...new Set([...readList<string>(hiddenKey), identity(room)]),
    ]),
  );
}
export function deleteSavedRoom(id: string) {
  localStorage.setItem(
    key,
    JSON.stringify(savedRooms().filter((item) => item.id !== id)),
  );
}
export function reconcileRooms(records: SavedRoom[], verifiedScopes: string[]) {
  const hidden = new Set(readList<string>(hiddenKey));
  const next = new Map(
    savedRooms()
      .filter((room) => !verifiedScopes.includes(room.scope))
      .map((room) => [identity(room), room]),
  );
  for (const record of records) {
    if (!hidden.has(identity(record))) next.set(identity(record), record);
  }
  const sorted = [...next.values()].sort((a, b) => b.visited - a.visited);
  localStorage.setItem(key, JSON.stringify(sorted));
  return savedRooms();
}
export function openSavedRoom(room: SavedRoom) {
  sessionStorage.setItem("seat-" + room.id, room.scope);
  location.assign("/?room=" + room.id);
}
