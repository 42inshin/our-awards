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
    : sessionStorage.getItem("seat-" + id) || "";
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
