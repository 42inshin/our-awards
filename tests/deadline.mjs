// Dedicated integration run. Creates an anonymous host and a short-lived ballot.
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
const base = new URL(process.env.TEST_URL);
assert.equal(base.protocol, "https:");
const client = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
);
const { data } = await client.auth.signInAnonymously();
assert.ok(data.session);
let id = "";
async function post(action, dataIn) {
  const res = await fetch(new URL("/api/room", base), {
    method: "POST",
    redirect: "error",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + data.session.access_token,
    },
    body: JSON.stringify({ action, id, data: dataIn }),
  });
  return res.json();
}
const deadline = Date.now() + 6500;
id = (
  await post("create", {
    title: "QA 마감",
    names: ["가", "나", "다"],
    awards: ["테스트상"],
    deadline,
    self: false,
  })
).id;
assert.ok(id);
const privateRows = await client.from("award_rooms").select("id").eq("id", id);
assert.ok(
  privateRows.error?.code === "42501" || privateRows.data?.length === 0,
);
const vote = [{ pick: 1, reason: "테스트" }];
const v = await post("vote", vote);
assert.equal(v.closed, 0);
assert.equal(v.results[0], null);
await new Promise((resolve) =>
  setTimeout(resolve, Math.max(0, deadline - Date.now() + 500)),
);
assert.ok((await post("vote", vote)).error);
const locked = await post("read");
assert.equal(locked.closed, deadline);
assert.equal(locked.results[0], null);
assert.equal((await post("advance", -1)).step, 0);
console.log(
  "Private room, deadline lock, delayed reveal and host transition passed",
);
