import { test } from "node:test";
import assert from "node:assert/strict";
import { apply, create, view, result, roomStatus } from "../lib/game";
const config = {
  names: ["a", "b", "c"],
  title: "night",
  awards: ["fun"],
  deadline: 10,
  self: false,
};
function setup() {
  const r = create(config, "A", 0);
  apply(r, "B", "join", r.codes[1], 1);
  apply(r, "C", "join", r.codes[2], 1);
  return r;
}
const ballot = (pick: number) => [{ pick, reason: "secret" }];
test("single claim, no outsiders, self, partial or late votes", () => {
  const r = setup();
  assert.throws(() => apply(r, "X", "join", r.codes[1], 1));
  assert.throws(() => view(r, "X"));
  assert.throws(() => apply(r, "B", "vote", ballot(1), 1));
  assert.throws(() => apply(r, "B", "vote", [], 1));
  assert.throws(() => apply(r, "B", "vote", ballot(2), 10));
  assert.deepEqual(view(r, "B").codes, []);
});
test("edits, freeze, host-only reveal and co-winners", () => {
  const r = setup();
  apply(r, "A", "vote", ballot(2), 1);
  apply(r, "A", "vote", ballot(1), 1);
  assert.ok(!JSON.stringify(view(r, "B")).includes("secret"));
  apply(r, "B", "vote", ballot(2), 2);
  apply(r, "C", "vote", ballot(0), 3);
  assert.equal(r.closed, 3);
  assert.throws(() => apply(r, "C", "vote", ballot(1), 4));
  assert.throws(() => apply(r, "B", "advance", -1, 4));
  assert.equal(view(r, "A").results[0], null);
  for (let j = -1; j < 2; j++) apply(r, "A", "advance", j, 5);
  for (let k = 0; k < 3; k++) {
    assert.equal(view(r, "C").results[0]?.nominees.length, k + 1);
    assert.deepEqual(view(r, "C").results[0]?.winners, []);
    apply(r, "A", "advance", "2." + k, 6);
    assert.throws(() => apply(r, "A", "advance", "2." + k, 6));
  }
  assert.deepEqual(view(r, "C").results[0]?.winners, []);
  assert.throws(() => apply(r, "A", "advance", 2, 5));
  apply(r, "A", "advance", 3, 6);
  assert.deepEqual(view(r, "C").results[0]?.winners, config.names);
});
test("never invent votes", () => {
  const r = setup();
  assert.deepEqual(result(r, 0).winners, []);
  apply(r, "A", "vote", ballot(1), 1);
  assert.deepEqual(result(r, 0).nominees, ["b"]);
});
test("seat and portrait permissions", () => {
  const r = setup();
  assert.throws(() => apply(r, "B", "join", r.codes[2], 2));
  apply(r, "B", "join", r.codes[1], 2);
  assert.throws(() => apply(r, "B", "photo", { index: 2, path: "photo" }, 2));
  apply(r, "B", "photo", { index: 1, path: "mine" }, 2);
  assert.equal(view(r, "A").photos[1], "mine");
  apply(r, "A", "photo", { index: 1, path: "" }, 2);
  assert.equal(view(r, "B").photos[1], "");
});

test("host can reissue a claimed unsubmitted invitation", () => {
  const r = setup();
  const old = r.codes[1];
  assert.throws(() => apply(r, "C", "reinvite", 1, 2));
  apply(r, "A", "reinvite", 1, 2);
  assert.notEqual(r.codes[1], old);
  assert.equal(r.users[1], "");
  assert.throws(() => apply(r, "B", "join", old, 2));
  assert.throws(() => apply(r, "B", "vote", ballot(2), 2));
  apply(r, "D", "join", r.codes[1], 2);
  apply(r, "D", "vote", ballot(2), 2);
  assert.throws(() => apply(r, "A", "reinvite", 1, 3));
});

test("contribution is opt in", () => {
  const room = create({ ...config, contributeAwards: true }, "A", 0);
  assert.equal(room.contributeAwards, true);
  assert.equal(create(config, "A", 0).contributeAwards, false);
});

test("host notice is optional and only the host can edit", () => {
  const r = create({ ...config, notice: "  환영합니다  " }, "A", 0);
  assert.equal(view(r, "A").notice, "환영합니다");
  apply(r, "B", "join", r.codes[1], 1);
  assert.throws(() => apply(r, "B", "notice", "invalid", 2));
  apply(r, "A", "notice", "공지 수정", 2);
  assert.equal(view(r, "B").notice, "공지 수정");
  assert.throws(() => apply(r, "A", "notice", "a".repeat(501), 2));
});

test("room edits preserve claimed seats and reject stale votes", () => {
  const r = setup();
  const edit = {
    title: "새 시상식",
    notice: "공지",
    deadline: 20,
    self: false,
    awards: ["새 상"],
    participants: r.names.map((name, index) => ({ index, name })),
    ballotVersion: 0,
  };
  const code = r.codes[1];
  assert.throws(() => apply(r, "B", "edit", edit, 2));
  apply(r, "A", "edit", edit, 2);
  assert.equal(r.title, "새 시상식");
  assert.equal(r.codes[1], code);
  assert.equal(r.users[1], "B");
  assert.throws(() => apply(r, "B", "vote", ballot(2), 3));
  apply(r, "B", "vote", { version: 1, ballot: ballot(2) }, 3);
  assert.throws(() =>
    apply(
      r,
      "A",
      "edit",
      { ...edit, ballotVersion: 1, awards: ["다른 상"] },
      4,
    ),
  );
  apply(r, "A", "edit", { ...edit, ballotVersion: 1, title: "제목 수정" }, 4);
  assert.equal(r.title, "제목 수정");
  apply(
    r,
    "A",
    "edit",
    {
      ...edit,
      ballotVersion: 1,
      title: "제목 수정",
      participants: [
        { index: 0, name: "호스트" },
        { index: 1, name: "새이름" },
        { index: 2, name: "c" },
      ],
    },
    5,
  );
  assert.deepEqual(r.names, ["호스트", "새이름", "c"]);
  assert.equal(r.votes[1]?.[0].pick, 2);
});

test("room status reflects deadline, closed voting, live and finish", () => {
  const r = setup();
  assert.equal(roomStatus(r, 1), "voting");
  assert.equal(roomStatus(r, 10), "waiting");
  r.closed = 5;
  assert.equal(roomStatus(r, 6), "waiting");
  r.step = 0;
  assert.equal(roomStatus(r, 6), "live");
  r.step = 6;
  assert.equal(roomStatus(r, 7), "finished");
});
