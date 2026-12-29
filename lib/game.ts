export type Config = {
  title: string;
  names: string[];
  awards: string[];
  deadline: number;
  self: boolean;
  contributeAwards?: boolean;
  notice?: string;
};
export type Ballot = { pick: number; reason: string }[];
export type Room = Config & {
  photos?: string[];
  spotlight?: number;
  ballotVersion?: number;
  users: string[];
  codes: string[];
  votes: (Ballot | null)[];
  closed: number;
  step: number;
  changed: number;
};
export type Result = {
  nominees: string[];
  winners: string[];
  messages: string[];
};
export function roomStatus(
  r: Pick<Room, "step" | "closed" | "deadline" | "awards">,
  now = Date.now(),
): import("./my-rooms").RoomStatus {
  if (r.step >= end(r)) return "finished";
  if (r.step >= 0) return "live";
  if (r.closed || now >= r.deadline) return "waiting";
  return "voting";
}
export const end = (r: Pick<Config, "awards">) => 1 + r.awards.length * 5;
export function check(
  ok: unknown,
  message = "입력 내용을 확인해 주세요.",
): asserts ok {
  if (!ok) throw new Error(message);
}
const valid = (s: string, n: number) =>
  typeof s === "string" && s === s.trim() && s.length > 0 && s.length <= n;
export function create(c: Config, user: string, now: number): Room {
  const { title, names, awards, deadline, self } = c;
  check(
    valid(title, 36) &&
      typeof self === "boolean" &&
      Number.isSafeInteger(deadline) &&
      deadline > now &&
      deadline <= now + 366 * 86400000,
    "제목과 마감 시각을 확인하세요. 마감은 1년 이내로 설정해 주세요.",
  );
  for (const [a, min, max, n] of [
    [names, 3, 30, 14],
    [awards, 1, 12, 24],
  ] as const)
    check(
      Array.isArray(a) &&
        a.length >= min &&
        a.length <= max &&
        new Set(a).size === a.length &&
        a.every((v) => valid(v, n)),
      "명단과 부문에 빈칸이나 중복이 없는지 확인하세요.",
    );
  check(
    c.notice === undefined ||
      (typeof c.notice === "string" && c.notice.length <= 500),
    "안내문은 500자 이하로 작성해 주세요.",
  );
  return {
    title,
    names,
    awards,
    deadline,
    self,
    contributeAwards: c.contributeAwards === true,
    notice: c.notice?.trim() || "",
    users: names.map((_, i) => (i ? "" : user)),
    codes: names.map((_, i) =>
      i ? crypto.randomUUID().replaceAll("-", "").slice(0, 16) : "",
    ),
    votes: names.map(() => null),
    step: -1,
    closed: 0,
    changed: now,
  };
}
export type RoomEdit = {
  title: string;
  notice: string;
  deadline: number;
  self: boolean;
  awards: string[];
  participants: { index: number | null; name: string }[];
  ballotVersion?: number;
};
export function editRoom(r: Room, user: string, data: RoomEdit, now: number) {
  check(r.users[0] === user, "주최자만 시상식을 수정할 수 있습니다.");
  check(
    valid(data.title, 36) &&
      typeof data.notice === "string" &&
      data.notice.length <= 500,
    "제목과 안내문을 확인하세요.",
  );
  check(
    (data.ballotVersion ?? 0) === (r.ballotVersion ?? 0),
    "설정이 변경되었습니다. 새로고침 후 다시 수정하세요.",
  );
  const sameSeats =
    Array.isArray(data.participants) &&
    data.participants.length === r.names.length &&
    data.participants.every((participant, index) => participant.index === index);
  const renameChange =
    sameSeats &&
    data.participants.some((participant, index) => participant.name !== r.names[index]);
  const structuralChange =
    JSON.stringify(data.awards) !== JSON.stringify(r.awards) ||
    data.self !== r.self ||
    !sameSeats;
  const voting = !r.closed && now < r.deadline && r.step < 0;
  check(
    !structuralChange || (voting && !r.votes.some(Boolean)),
    "투표가 시작되어 명단이나 부문을 변경할 수 없습니다.",
  );
  check(
    !renameChange || r.step < 0,
    "시상식이 시작되어 참가자 이름을 변경할 수 없습니다.",
  );
  if (renameChange && !structuralChange) {
    const names = data.participants.map((p) => p.name);
    check(
      new Set(names).size === names.length && names.every((v) => valid(v, 14)),
      "참가자 이름에 빈칸이나 중복이 없는지 확인하세요.",
    );
    r.names = names;
  }
  if (voting) {
    check(
      Number.isSafeInteger(data.deadline) &&
        data.deadline > now &&
        data.deadline <= now + 366 * 86400000,
      "마감 시각을 확인하세요.",
    );
    if (structuralChange) {
      check(
        Array.isArray(data.participants) &&
          data.participants.length >= 3 &&
          data.participants.length <= 30 &&
          data.participants[0].index === 0,
        "참가자 명단을 확인하세요.",
      );
      const previous = data.participants.flatMap((p) =>
        p.index === null ? [] : [p.index],
      );
      check(
        new Set(previous).size === previous.length &&
          previous.every(
            (i) => Number.isInteger(i) && i >= 0 && i < r.names.length,
          ) &&
          r.users.every((u, i) => !u || previous.includes(i)),
        "이미 입장한 참가자는 삭제할 수 없습니다.",
      );
      check(typeof data.self === "boolean", "본인 투표 설정을 확인하세요.");
      create(
        {
          title: data.title,
          notice: data.notice,
          deadline: data.deadline,
          self: data.self,
          awards: data.awards,
          names: data.participants.map((p) => p.name),
        },
        user,
        now,
      );
      const originalUsers = r.users,
        originalCodes = r.codes,
        originalPhotos = r.photos;
      r.names = data.participants.map((p) => p.name);
      r.awards = data.awards;
      r.self = data.self;
      r.users = data.participants.map((p) =>
        p.index === null ? "" : originalUsers[p.index],
      );
      r.codes = data.participants.map((p) =>
        p.index === null
          ? crypto.randomUUID().replaceAll("-", "").slice(0, 16)
          : originalCodes[p.index],
      );
      r.photos = data.participants.map((p) =>
        p.index === null ? "" : originalPhotos?.[p.index] || "",
      );
      r.votes = r.names.map(() => null);
      r.ballotVersion = (r.ballotVersion ?? 0) + 1;
    }
    r.deadline = data.deadline;
  }
  r.title = data.title;
  r.notice = data.notice.trim();
}
export function apply(
  r: Room,
  user: string,
  action: string,
  data: unknown,
  now: number,
) {
  const me = r.users.indexOf(user);
  if (action === "join" && me >= 0) {
    check(me > 0 && r.codes[me] === data, "이 초대는 다른 참가자용입니다.");
    return;
  }
  if (action === "join" && me < 0) {
    const i = r.codes.indexOf(String(data));
    check(i > 0 && !r.users[i], "코드가 틀리거나 이미 사용됐습니다.");
    r.users[i] = user;
    return;
  }
  check(me >= 0, "개인 초대 코드가 필요합니다.");
  if (action === "edit") {
    editRoom(r, user, data as RoomEdit, now);
  } else if (action === "notice") {
    check(
      me === 0 && typeof data === "string" && data.length <= 500,
      "주최자만 안내문을 수정할 수 있습니다.",
    );
    r.notice = data.trim();
  } else if (action === "reinvite") {
    const index = data as number;
    check(
      me === 0 &&
        !r.closed &&
        now < r.deadline &&
        Number.isInteger(index) &&
        index > 0 &&
        index < r.names.length &&
        !r.votes[index],
      "미제출 참가자만 초대를 재발급할 수 있습니다.",
    );
    r.users[index] = "";
    r.codes[index] = crypto.randomUUID().replaceAll("-", "").slice(0, 16);
  } else if (action === "photo") {
    const { index, path } = data as { index: number; path: string };
    check(
      Number.isInteger(index) &&
        index >= 0 &&
        index < r.names.length &&
        (me === 0 || me === index) &&
        r.step < 0,
      "사진을 변경할 권한이 없습니다.",
    );
    r.photos ??= r.names.map(() => "");
    r.photos[index] = path;
  } else if (action === "vote") {
    check(!r.closed && now < r.deadline, "이미 마감됐습니다.");
    const submission = Array.isArray(data)
      ? { version: 0, ballot: data }
      : (data as { version: number; ballot: Ballot });
    check(
      submission?.version === (r.ballotVersion ?? 0),
      "시상 부문이 변경되었습니다. 투표를 다시 시작해 주세요.",
    );
    const ballot = submission.ballot;
    check(Array.isArray(ballot) && ballot.length === r.awards.length);
    r.votes[me] = ballot.map((v) => {
      check(
        v &&
          Number.isInteger(v.pick) &&
          v.pick >= 0 &&
          v.pick < r.names.length &&
          (r.self || me !== v.pick) &&
          typeof v.reason === "string" &&
          v.reason.length <= 120,
      );
      return { pick: v.pick, reason: v.reason.trim() };
    });
    if (r.votes.every(Boolean)) r.closed = now;
  } else if (action === "advance") {
    const presenting = r.step % 5 === 2;
    const focus = r.spotlight ?? 0;
    const expected = presenting ? r.step + "." + focus : r.step;
    check(
      me === 0 && r.closed && expected === data && r.step < end(r),
      "진행 상태를 다시 확인하세요.",
    );
    if (
      presenting &&
      focus + 1 < result(r, Math.floor(r.step / 5)).nominees.length
    )
      r.spotlight = focus + 1;
    else {
      r.spotlight = 0;
      r.step = r.votes.some(Boolean) ? r.step + 1 : end(r);
    }

    r.changed = now;
  } else check(action === "join" || action === "read");
}
// Results are pure functions of immutable ballots. Never serialize the room.
export function result(r: Room, i: number): Result {
  const votes = r.votes.flatMap((b) => (b ? [b[i]] : []));
  const ranked = r.names
    .map((name, id) => ({
      name,
      id,
      n: votes.filter((v) => v.pick === id).length,
    }))
    .filter((a) => a.n)
    .sort((a, b) => b.n - a.n);
  const winners = ranked.filter((a) => a.n === ranked[0].n);
  return {
    nominees: ranked
      .slice(0, 3)
      .sort((a, b) => a.id - b.id)
      .map((a) => a.name),
    winners: winners.map((a) => a.name),
    messages: votes
      .filter((v) => winners.some((w) => w.id === v.pick) && v.reason)
      .map((v) => v.reason)
      .sort(),
  };
}
export function view(r: Room, user: string) {
  const me = r.users.indexOf(user);
  check(me >= 0);
  const { title, names, awards, deadline, self, closed, changed, step } = r;
  return {
    title,
    names,
    awards,
    deadline,
    self,
    closed,
    changed,
    step,
    me,
    notice: r.notice || "",
    status: roomStatus(r),
    ballotVersion: r.ballotVersion ?? 0,
    joined: me === 0 ? r.users.map(Boolean) : [],
    spotlight: r.spotlight ?? 0,
    count: step % 5 === 2 ? result(r, Math.floor(step / 5)).nominees.length : 0,
    photos: r.photos ?? names.map(() => ""),
    submitted: r.votes.map(Boolean),
    codes: me === 0 ? r.codes.map((c, i) => (r.users[i] ? "" : c)) : [],
    mine: r.votes[me],
    results: awards.map((_, i) => {
      const phase = step - 5 * i;
      if (!closed || phase < 2) return null;
      const a = result(r, i);
      return phase >= 4
        ? a
        : {
            nominees:
              phase === 2
                ? a.nominees.slice(0, (r.spotlight ?? 0) + 1)
                : a.nominees,
            winners: [],
            messages: [],
          };
    }),
  };
}
export type View = ReturnType<typeof view>;
