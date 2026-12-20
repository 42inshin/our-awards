import { savedRooms, type SavedRoom } from "./my-rooms";
import { createClient } from "@supabase/supabase-js";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
function client(scope: string) {
  return url && key
    ? createClient(url, key, {
        auth: {
          ...(scope ? { storageKey: "oa-" + scope } : {}),
          detectSessionInUrl: false,
        },
      })
    : null;
}
export let db = client("");
export function currentSeat() {
  return scope;
}
let scope = "";
export async function selectSeat(id: string, code?: string) {
  if (code && !scope && (!db || (await db.auth.getSession()).data.session)) {
    if ((await api("legacy", id, code)).matched) return;
  }
  const next = code
    ? Array.from(
        new Uint8Array(
          await crypto.subtle.digest(
            "SHA-256",
            new TextEncoder().encode(id + ":" + code),
          ),
        ),
      )
        .map((x) => x.toString(16).padStart(2, "0"))
        .join("")
    : (sessionStorage.getItem("seat-" + id) ??
      (() => {
        const entries = savedRooms().filter((room) => room.id === id);
        return entries.length === 1 ? entries[0].scope : "";
      })());
  if (next !== scope) {
    db?.auth.stopAutoRefresh();
    scope = next;
    db = client(scope);
  }
}
export function rememberSeat(id: string) {
  if (scope) sessionStorage.setItem("seat-" + id, scope);
  else sessionStorage.removeItem("seat-" + id);
}
export async function api(action: string, id = "", data?: unknown) {
  let token = "";
  if (db) {
    let {
      data: { session },
    } = await db.auth.getSession();
    if (!session) session = (await db.auth.signInAnonymously()).data.session;
    if (!session) throw Error("익명 로그인을 확인해 주세요.");
    token = session.access_token;
  }
  const res = await fetch("/api/room", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Seat": scope,
      Authorization: "Bearer " + token,
    },
    body: JSON.stringify({ action, id, data }),
  });
  const value = await res.json();
  if (!res.ok) throw Error(value.error);
  return value;
}

/** Recover rooms associated with anonymous sessions already stored on this browser. */
export async function recoverRooms(): Promise<{
  records: SavedRoom[];
  verifiedScopes: string[];
}> {
  if (!db) {
    const records = await api("myRooms");
    return {
      records: records.map((record: Omit<SavedRoom, "scope">) => ({
        ...record,
        scope: "",
      })),
      verifiedScopes: [""],
    };
  }
  const knownScopes = new Set<string>([""]);
  for (let i = 0; i < localStorage.length; i++) {
    const match = localStorage.key(i)?.match(/^oa-([a-f0-9]{64})$/);
    if (match) knownScopes.add(match[1]);
  }
  const records: SavedRoom[] = [];
  const verifiedScopes: string[] = [];
  for (const knownScope of knownScopes) {
    const lookup: ReturnType<typeof client> =
      knownScope === scope ? db : client(knownScope);
    try {
      const session = (await lookup!.auth.getSession()).data.session;
      if (!session) continue;
      const response = await fetch("/api/room", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + session.access_token,
        },
        body: JSON.stringify({ action: "myRooms" }),
      });
      if (!response.ok) continue;
      const rooms: Omit<SavedRoom, "scope">[] = await response.json();
      verifiedScopes.push(knownScope);
      records.push(...rooms.map((room) => ({ ...room, scope: knownScope })));
    } catch {
      // Locally saved entries remain available if a session or connection fails.
    } finally {
      if (lookup !== db) lookup?.auth.stopAutoRefresh();
    }
  }
  return { records, verifiedScopes };
}

export async function roomRequest(
  room: SavedRoom,
  action: string,
  data?: unknown,
) {
  const lookup = room.scope === scope ? db : client(room.scope);
  try {
    const session = lookup
      ? (await lookup.auth.getSession()).data.session
      : null;
    if (lookup && !session) throw Error("개인 링크로 다시 입장해 주세요.");
    const res = await fetch("/api/room", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Seat": room.scope,
        Authorization: "Bearer " + (session?.access_token || ""),
      },
      body: JSON.stringify({ action, id: room.id, data }),
    });
    const result = await res.json();
    if (!res.ok || result.join || (result.deleted && action !== "delete"))
      throw Error(result.error || "이 시상식에 접근할 수 없습니다.");
    return result;
  } finally {
    if (lookup !== db) lookup?.auth.stopAutoRefresh();
  }
}
