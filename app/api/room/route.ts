import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { suggestions } from "@/lib/suggestions";
import { check, create, view, apply, Room, roomStatus } from "@/lib/game";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const memory = globalThis as typeof globalThis & {
  rooms?: Map<string, Room>;
  sessions?: Set<string>;
};
const rooms = (memory.rooms ??= new Map<string, Room>());
const sessions = (memory.sessions ??= new Set<string>());
const signed = new Map<string, { url: string; until: number }>();
export async function POST(req: NextRequest) {
  try {
    check(
      req.headers.get("content-type") === "application/json" &&
        Number(req.headers.get("content-length")) <= 1200000,
    );
    const { action, id, data } = await req.json();
    const db =
      url && key
        ? createClient(url, key, {
            auth: { persistSession: false, autoRefreshToken: false },
          })
        : null;
    check(
      db ||
        (!url &&
          !key &&
          !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY &&
          !process.env.VERCEL),
      "Supabase 설정이 필요합니다.",
    );
    if (action === "suggestions") {
      const { data: popular } = db
        ? await db.rpc("popular_award_names")
        : { data: [] };
      return NextResponse.json({
        suggestions: suggestions(
          (popular || []).map((row: { name: string }) => row.name),
        ),
      });
    }
    const scope = req.headers.get("x-seat") || "";
    check(!scope || /^[a-f0-9]{64}$/.test(scope));
    const cookie = "oa" + scope;
    let user = req.cookies.get(cookie)?.value || "";
    if (db) {
      const auth = await db.auth.getUser(
        req.headers.get("authorization")?.slice(7) || "",
      );
      check(auth.data.user, "세션을 확인해 주세요.");
      user = auth.data.user.id;
    } else if (!sessions.has(user)) {
      user = crypto.randomUUID();
      sessions.add(user);
    }
    function reply(value: unknown) {
      const res = NextResponse.json(value);
      if (!db)
        res.cookies.set(cookie, user, {
          httpOnly: true,
          sameSite: "lax",
          path: "/",
          maxAge: 31536000,
        });
      return res;
    }
    if (action === "myRooms") {
      const records = db
        ? await db
            .from("award_rooms")
            .select("id,body")
            .contains("body", { users: [user] })
        : {
            data: Array.from(rooms, ([id, body]) => ({ id, body })).filter(
              (row) => row.body.users.includes(user),
            ),
          };
      check(
        !("error" in records) || !records.error,
        "시상식 목록을 불러오지 못했습니다.",
      );
      return reply(
        (records.data || []).map(({ id, body }: { id: string; body: Room }) => {
          const me = body.users.indexOf(user);
          return {
            id,
            title: body.title,
            name: body.names[me],
            host: me === 0,
            visited: body.changed,
            status: roomStatus(body),
          };
        }),
      );
    }
    if (action === "create") {
      const room = create(data, user, Date.now()),
        roomId = crypto.randomUUID();
      if (db) {
        const { error } = await db
          .from("award_rooms")
          .insert({ id: roomId, body: room });
        check(!error, "저장 실패 · DB 설정을 확인하세요.");
      } else rooms.set(roomId, room);
      return reply({ id: roomId });
    }
    check(typeof id === "string" && /^[0-9a-f-]{36}$/.test(id));
    let uploaded = "";
    const bucket = db?.storage.from("awards");
    async function snapshot(room: Room) {
      const v = view(room, user);
      if (bucket && v.photos.some(Boolean)) {
        const paths = v.photos.filter(Boolean);
        const missing = paths.filter(
          (p) => (signed.get(p)?.until || 0) < Date.now(),
        );
        if (missing.length) {
          const { data: urls } = await bucket.createSignedUrls(missing, 3600);
          if (signed.size > 2000) signed.clear();
          for (const item of urls || [])
            if (item.path && item.signedUrl)
              signed.set(item.path, {
                url: item.signedUrl,
                until: Date.now() + 3000000,
              });
        }
        v.photos = v.photos.map((path) => signed.get(path)?.url || "");
      }
      return reply(v);
    }
    for (let i = 0; i < 12; i++) {
      const row = db
        ? await db
            .from("award_rooms")
            .select("body,rev")
            .eq("id", id)
            .maybeSingle()
        : null;
      check(!row?.error, "저장소 연결 실패");
      const r: Room = db ? row?.data?.body : structuredClone(rooms.get(id));
      if (!r && action === "read") return reply({ deleted: true });
      check(r, "시상식을 찾을 수 없습니다.");
      if (action === "delete") {
        check(r.users[0] === user, "주최자만 시상식을 삭제할 수 있습니다.");
        if (db) {
          const { data: deleted, error } = await db
            .from("award_rooms")
            .delete()
            .eq("id", id)
            .eq("rev", row!.data!.rev)
            .select("id")
            .maybeSingle();
          check(!error, "시상식을 삭제할 수 없습니다.");
          if (!deleted) continue;
          const paths = (r.photos || []).filter((p) =>
            p.startsWith("portraits/" + id + "/"),
          );
          if (paths.length) await bucket!.remove(paths);
        } else rooms.delete(id);
        return reply({ deleted: true });
      }
      const now = Date.now();
      const expired = !r.closed && now >= r.deadline;
      if (expired && !db) r.closed = r.deadline;
      if (action === "read" && !r.users.includes(user))
        return reply({ join: true });
      if (action === "legacy") {
        const seat = r.codes.indexOf(data);
        return reply({ matched: seat > 0 && r.users[seat] === user });
      }
      if (action === "invite") {
        const seat = r.codes.indexOf(data);
        check(seat > 0, "유효하지 않은 초대 링크입니다.");
        check(
          !r.users[seat] || r.users[seat] === user,
          "이미 다른 브라우저에서 등록한 초대입니다. 처음 입장한 브라우저를 사용하세요.",
        );
        return reply({
          join: true,
          name: r.names[seat],
          title: r.title,
          notice: r.notice || "",
        });
      }
      let previous = "";
      if (action === "photo") {
        previous = r.photos?.[data.index] || "";
        const index = data.index;
        apply(r, user, "photo", { index, path: "" }, now);
        if (data.image && !uploaded) {
          check(
            typeof data.image === "string" &&
              data.image.startsWith("data:image/png;base64,"),
          );
          const raw = Buffer.from(data.image.split(",")[1], "base64");
          check(
            raw.length <= 800000 &&
              raw.subarray(0, 8).toString("hex") === "89504e470d0a1a0a" &&
              raw.readUInt32BE(16) === 384 &&
              raw.readUInt32BE(20) === 384,
          );
          if (bucket) {
            uploaded = "portraits/" + id + "/" + crypto.randomUUID() + ".png";
            const { error } = await bucket.upload(uploaded, raw, {
              contentType: "image/png",
            });
            check(!error, "사진 저장에 실패했습니다.");
          } else uploaded = data.image;
        }
        apply(r, user, "photo", { index, path: uploaded }, now);
      } else apply(r, user, action, data, now);
      if (expired || action !== "read") {
        if (db) {
          const { data: saved, error } = await db
            .from("award_rooms")
            .update({ body: r })
            .eq("id", id)
            .eq("rev", row!.data!.rev)
            .select("body")
            .maybeSingle();
          check(!error, "마감 또는 저장 오류입니다. 다시 확인해 주세요.");
          if (!saved) continue;
          if (previous && bucket) {
            signed.delete(previous);
            await bucket.remove([previous]);
          }
          return snapshot(saved.body);
        }
        rooms.set(id, r);
      }
      return snapshot(r);
    }
    throw Error("잠시 후 다시 시도해 주세요.");
  } catch (e) {
    return NextResponse.json(
      {
        error:
          e instanceof Error && /[가-힣]/.test(e.message)
            ? e.message
            : "요청을 처리할 수 없습니다.",
      },
      { status: 400 },
    );
  }
}
