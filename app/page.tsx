"use client";
import { warmup } from "@/lib/music";
import { useState, useEffect, useRef } from "react";
import {
  Volume2,
  VolumeX,
  Play,
  ArrowRight,
  Star,
  BookOpen,
  X,
  Copy,
  Plus,
  Trash2,
  Maximize,
  GripVertical,
  ChevronUp,
  ChevronDown,
} from "lucide-react";
import { MotionConfig } from "motion/react";
import { Button as B } from "@/components/ui/button";
import { View, Ballot, end } from "@/lib/game";
import { Portrait, PhotoEditor } from "@/components/portrait";
import { saveRoom, deleteSavedRoom } from "@/lib/my-rooms";
import MyRooms from "@/components/my-rooms";
import { api, db, selectSeat, rememberSeat, currentSeat } from "@/lib/client";
import { suggestions } from "@/lib/suggestions";
import { preview } from "@/lib/preview";
import Stage from "@/components/stage";
import { Particles } from "@/components/particles";

type Send = (action: string, data?: unknown) => Promise<void>;
export default function Home() {
  const [id, setId] = useState(""),
    [room, setRoom] = useState<View>(),
    [join, setJoin] = useState(false),
    [code, setCode] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [audio, setAudio] = useState<AudioContext>(),
    [editing, setEditing] = useState(false),
    [canFullscreen, setCanFullscreen] = useState(true);
  const audioRef = useRef<AudioContext | undefined>(undefined);
  audioRef.current = audio;
  const SOUND_KEY = "our-awards:sound";
  function enableSound() {
    if (audioRef.current && audioRef.current.state !== "closed") {
      void audioRef.current.resume();
      return;
    }
    const a = new AudioContext();
    audioRef.current = a;
    void a.resume();
    warmup(a);
    setAudio(a);
  }
  function disableSound() {
    const current = audioRef.current;
    audioRef.current = undefined;
    if (current && current.state !== "closed") void current.close();
    setAudio(undefined);
  }
  function toggleSound() {
    if (audioRef.current) {
      try {
        localStorage.setItem(SOUND_KEY, "0");
      } catch {}
      disableSound();
    } else {
      try {
        localStorage.setItem(SOUND_KEY, "1");
      } catch {}
      enableSound();
    }
  }
  useEffect(() => {
    try {
      if (localStorage.getItem(SOUND_KEY) === "1") enableSound();
    } catch {}
    setCanFullscreen(
      Boolean(
        document.fullscreenEnabled &&
          document.documentElement.requestFullscreen,
      ),
    );
    const unlock = () => {
      if (audioRef.current?.state === "suspended")
        void audioRef.current.resume();
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key !== SOUND_KEY) return;
      if (e.newValue === "1") enableSound();
      else disableSound();
    };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("storage", onStorage);
      disableSound();
    };
  }, []);
  const guide = useRef<HTMLDialogElement>(null),
    serial = useRef(0);
  const [invite, setInvite] = useState<{
    name: string;
    title: string;
    notice?: string;
  }>();
  const init = useRef(false);
  async function inspect(id: string, code: string) {
    setBusy(true);
    setError("");
    setInvite(undefined);
    try {
      if (!/^[a-f0-9]{16}$/.test(code))
        throw Error("개인 링크나 초대 코드를 확인하세요.");
      await selectSeat(id, code);
      setInvite(await api("invite", id, code));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    const reload = () => {
      if (location.hash) location.reload();
    };
    const pageshow = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload();
    };
    const popstate = () => {
      const q = new URLSearchParams(location.search);
      const rid = q.get("room") || "";
      if (rid) location.reload();
      else {
        setRoom(undefined);
        setJoin(false);
        setEditing(false);
        setError("");
        setId(q.get("page") || "");
      }
    };
    window.addEventListener("hashchange", reload);
    window.addEventListener("pageshow", pageshow);
    window.addEventListener("popstate", popstate);
    if (!init.current) {
      init.current = true;
      const q = new URLSearchParams(location.search),
        rid = q.get("room") || "",
        raw = location.hash.slice(1);
      if (rid && (raw || q.has("invite"))) {
        history.replaceState(null, "", "/?room=" + rid + "&invite=1");
        setJoin(true);
        setId(rid);
        if (raw) {
          setCode(raw);
          void inspect(rid, raw);
        }
      } else if (rid) void selectSeat(rid).then(() => setId(rid));
      else setId(q.get("page") || "");
    }
    return () => {
      window.removeEventListener("hashchange", reload);
      window.removeEventListener("pageshow", pageshow);
      window.removeEventListener("popstate", popstate);
    };
  }, []);
  const live = id.length === 36;
  async function send(action: string, data?: unknown) {
    const n = ++serial.current;
    if (action !== "read") setBusy(true);
    try {
      const value = await api(action, id, data);
      if (action === "create") {
        location.assign("/?room=" + value.id);
        return;
      }
      if (n !== serial.current) return;
      if (value.deleted) {
        deleteSavedRoom(id);
        setRoom(undefined);
        setJoin(false);
        setEditing(false);
        history.replaceState(null, "", "/?page=my");
        setId("my");
        setError("삭제되었거나 찾을 수 없는 시상식입니다.");
        return;
      }
      setJoin(!!value.join);
      if (value.join) {
        setRoom(undefined);
        setEditing(false);
      }
      if (!value.join) {
        setRoom(value);
        saveRoom(
          {
            id,
            scope: currentSeat(),
            title: value.title,
            name: value.names[value.me],
            host: value.me === 0,
            visited: Date.now(),
            status: value.status,
          },
          action === "join",
        );
        if (action === "join") {
          rememberSeat(id);
          history.replaceState(null, "", "/?room=" + id);
        }
      }
      if (action === "vote") setEditing(false);
      if (action !== "read") setError("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      if (n === serial.current) setBusy(false);
    }
  }
  useEffect(() => {
    if (!live || busy || join || room?.step === end(room || preview)) return;
    let loading = false;
    const read = () => {
      if (!loading) {
        loading = true;
        void send("read").finally(() => {
          loading = false;
        });
      }
    };
    read();
    const timer = setInterval(read, db ? 5000 : 1450);
    const channel = db
      ?.channel(id)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "award_ticks",
          filter: "id=eq." + id,
        },
        read,
      )
      .subscribe();
    return () => {
      clearInterval(timer);
      if (channel) void db?.removeChannel(channel);
    };
  }, [id, busy, join, live, room?.step === end(room || preview)]);
  const stage = id === "preview" || (!!room && room.step >= 0);
  return (
    <MotionConfig reducedMotion="user">
      <header>
        <a className="brand" href="/">
          <Star fill="currentColor" /> OUR AWARDS
        </a>
        <div className="flex items-center gap-3">
          {!stage && id !== "my" && (
            <a className="text-sm" href="/?page=my">
              내 시상식
            </a>
          )}
          <button
            aria-label={audio ? "소리 끄기" : "소리 켜기"}
            aria-pressed={!!audio}
            onClick={toggleSound}
          >
            {audio ? <Volume2 /> : <VolumeX />}
            <span>{audio ? "소리 켜짐" : "소리 꺼짐"}</span>
          </button>
          {stage ? (
            canFullscreen && (
              <button
                className="fullscreenBtn"
                aria-label="전체 화면"
                onClick={() =>
                  document.fullscreenElement
                    ? document.exitFullscreen()
                    : document.documentElement.requestFullscreen?.()
                }
              >
                <Maximize />
              </button>
            )
          ) : (
            <button onClick={() => guide.current?.showModal()}>
              <BookOpen />
              이용 방법
            </button>
          )}
        </div>
      </header>
      <dialog ref={guide}>
        <button
          className="float-right"
          aria-label="닫기"
          onClick={() => guide.current?.close()}
        >
          <X />
        </button>
        <h2>이용 방법</h2>
        {[
          "명단과 시상 부문을 만들고 각자에게 개인 링크를 보내세요.",
          "한 부문에 한 표씩 투표하세요. 모두 제출하거나 마감 시간이 되면 투표가 끝나요.",
          "같은 링크에서 주최자의 진행에 따라 후보와 수상자를 만나세요.",
          "상장을 저장하고, 시상식이 끝나면 다시 감상하세요.",
        ].map((v, i) => (
          <p className="my-5" key={i}>
            0{i + 1}　{v}
          </p>
        ))}
        {!db && <p>로컬 데모 · 서버 재시작 시 기록이 사라집니다.</p>}
      </dialog>
      {!id ? (
        <main className="hero">
          <div className="ambient-light" aria-hidden="true" />
          <Particles />
          <div className="titleBlock">
            <div className="eyebrow">우리들의 시상식</div>
            <h1>OUR AWARDS</h1>
            <p>함께한 시간, 우리만의 상으로 기억해요.</p>
            <nav>
              <B asChild>
                <a href="/?page=create">
                  시상식 만들기 <ArrowRight />
                </a>
              </B>
              <B variant="outline" asChild>
                <a
                  href="/?page=preview"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
                      return;
                    e.preventDefault();
                    history.pushState(null, "", "/?page=preview");
                    setId("preview");
                  }}
                >
                  <Play fill="currentColor" />
                  시상식 미리보기
                </a>
              </B>
            </nav>
          </div>
          <small>
            {db
              ? "초대받으셨나요? 받은 링크로 입장해 주세요."
              : "로컬 데모 · 서버 재시작 시 초기화"}
          </small>
        </main>
      ) : stage ? (
        <Stage
          room={room || preview}
          audio={audio}
          demo={!room}
          advance={() =>
            send(
              "advance",
              room && room.step % 5 === 2
                ? room.step + "." + room.spotlight
                : room?.step,
            )
          }
          busy={busy}
        />
      ) : (
        <main className="utility">
          <Particles />
          <section>
            {!db && <small>로컬 데모 · 서버 재시작 시 초기화</small>}
            <fieldset disabled={busy}>
              {id === "my" ? (
                <MyRooms />
              ) : id === "create" ? (
                <Wizard send={send} />
              ) : join ? (
                <>
                  {invite ? (
                    <>
                      <b>{invite.title}</b>
                      <h2>{invite.name} 님, 맞으신가요?</h2>
                      <p>본인에게 온 링크라면 바로 입장하세요.</p>
                      {invite.notice && <Notice text={invite.notice} />}
                      <p className="text-sm">
                        모든 시상 부문에 투표한 뒤 제출하세요. 전원이 제출하거나
                        마감되면 주최자가 시상식을 진행합니다.
                      </p>
                      <B
                        className="w-full h-13 text-base"
                        onClick={() => send("join", code)}
                      >
                        입장하기
                      </B>
                      <B
                        variant="ghost"
                        onClick={() => {
                          setCode("");
                          setInvite(undefined);
                        }}
                      >
                        다른 초대 사용
                      </B>
                    </>
                  ) : busy ? (
                    <p>초대장을 확인하고 있어요…</p>
                  ) : (
                    <>
                      <h2>개인 초대로 입장하기</h2>
                      <p>
                        개인 링크를 열거나 여기에 붙여 넣으세요. 초대 코드만
                        입력해도 됩니다.
                      </p>
                      <input
                        placeholder="개인 링크 또는 코드"
                        autoComplete="off"
                        value={code}
                        onChange={(e) =>
                          setCode(e.target.value.trim().split("#").pop() || "")
                        }
                      />
                      <B disabled={!code} onClick={() => inspect(id, code)}>
                        초대 확인
                      </B>
                    </>
                  )}
                </>
              ) : room ? (
                editing && !room.closed ? (
                  <Vote
                    key={room.ballotVersion}
                    r={room}
                    send={send}
                    back={() => setEditing(false)}
                  />
                ) : (
                  <Lobby r={room} vote={() => setEditing(true)} send={send} />
                )
              ) : (
                <p>시상식에 연결 중입니다…</p>
              )}
            </fieldset>
          </section>
        </main>
      )}
      {error && (
        <button role="alert" className="toast" onClick={() => setError("")}>
          {error}　×
        </button>
      )}
    </MotionConfig>
  );
}

function Wizard({ send }: { send: Send }) {
  const [step, S] = useState(0),
    [title, T] = useState("우리들의 시상식"),
    [notice, setNotice] = useState(""),
    [names, N] = useState(["", "", ""]),
    [awards, A] = useState(preview.awards),
    [self, Y] = useState(false),
    [contributeAwards, setContributeAwards] = useState(false),
    [recommended, setRecommended] = useState(suggestions),
    [dragging, setDragging] = useState<number | null>(null),
    [dropTarget, setDropTarget] = useState<number | null>(null),
    [date, D] = useState(() =>
      new Date(Date.now() + 86400000 - new Date().getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16),
    );
  const items = step === 1 ? names : awards,
    set = step === 1 ? N : A,
    label = step === 1 ? "참가자" : "시상 부문",
    min = step === 1 ? 3 : 1,
    max = step === 1 ? 30 : 12;
  const cleaned = items.map((v) => v.trim());
  const scrollDrag = useRef<{
    y: number;
    scroll: number;
    moved: boolean;
  } | null>(null);
  useEffect(() => {
    if (step !== 2) return;
    let active = true;
    fetch("/api/room", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "suggestions" }),
    })
      .then((response) => response.json())
      .then((value) => {
        if (active && Array.isArray(value.suggestions))
          setRecommended(value.suggestions);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [step]);
  function moveAward(from: number, to: number) {
    if (to < 0 || to >= awards.length || from === to) return;
    A((previous) => {
      const next = [...previous];
      const [award] = next.splice(from, 1);
      next.splice(to, 0, award);
      return next;
    });
  }
  function targetAt(x: number, y: number) {
    const row = document
      .elementFromPoint(x, y)
      ?.closest<HTMLElement>("[data-award-row]");
    return row ? Number(row.dataset.awardRow) : null;
  }
  return (
    <>
      <b>CREATE　/　0{step + 1} — 03</b>
      <h2>{["시상식 만들기", "함께할 사람들", "시상 부문 정하기"][step]}</h2>
      {!step ? (
        <>
          <label>
            시상식 이름
            <input
              maxLength={36}
              value={title}
              onChange={(e) => T(e.target.value)}
            />
          </label>
          <label>
            투표 마감 · 내 기기 시간
            <input
              type="datetime-local"
              value={date}
              onChange={(e) => D(e.target.value)}
            />
          </label>
          <p>전원이 제출하면 즉시 마감됩니다.</p>
          <label>
            주최자 안내문 (선택)
            <textarea
              maxLength={500}
              value={notice}
              onChange={(e) => setNotice(e.target.value)}
              placeholder="모임 안내, 투표 기준, 시상식 일정 등을 적어 주세요."
            />
          </label>
          <label className="flex gap-2">
            <input type="checkbox" checked={self} onChange={() => Y(!self)} />
            본인 투표 허용
          </label>
        </>
      ) : (
        <>
          <p>
            {step === 1
              ? "주최자 포함 3~30명 · 별명은 서로 다르게 입력하세요."
              : "1~12개 · 위에서부터 순서대로 발표해요."}
          </p>
          {step === 2 && (
            <div className="awardSuggestions">
              <strong>추천 시상 부문</strong>
              <div
                className="suggestionScroll"
                aria-label="추천 시상 부문 목록"
                tabIndex={0}
                onPointerDown={(e) => {
                  if (e.pointerType === "mouse" && e.button === 0)
                    scrollDrag.current = {
                      y: e.clientY,
                      scroll: e.currentTarget.scrollTop,
                      moved: false,
                    };
                }}
                onPointerMove={(e) => {
                  const drag = scrollDrag.current;
                  if (!drag || e.pointerType !== "mouse" || !(e.buttons & 1))
                    return;
                  if (Math.abs(e.clientY - drag.y) > 5) {
                    drag.moved = true;
                    e.currentTarget.setPointerCapture(e.pointerId);
                  }
                  if (drag.moved)
                    e.currentTarget.scrollTop =
                      drag.scroll + drag.y - e.clientY;
                }}
                onPointerUp={() => {
                  window.setTimeout(() => {
                    scrollDrag.current = null;
                  }, 0);
                }}
                onPointerCancel={() => {
                  scrollDrag.current = null;
                }}
                onClickCapture={(e) => {
                  if (scrollDrag.current?.moved) {
                    e.preventDefault();
                    e.stopPropagation();
                  }
                }}
              >
                {recommended.map((example) => (
                  <B
                    key={example}
                    variant="outline"
                    className="h-9 px-3"
                    disabled={
                      cleaned.includes(example) ||
                      (items.length >= max && cleaned.every(Boolean))
                    }
                    onClick={() => {
                      const empty = cleaned.indexOf("");
                      A(
                        empty >= 0
                          ? awards.map((award, index) =>
                              index === empty ? example : award,
                            )
                          : [...awards, example],
                      );
                    }}
                  >
                    <Plus />
                    {example}
                  </B>
                ))}
              </div>
            </div>
          )}
          {items.map((v, i) => (
            <div
              className={
                "wizardRow" +
                (step === 2 ? " awardRow" : "") +
                (dragging === i ? " dragging" : "") +
                (dropTarget === i && dragging !== i ? " dropTarget" : "")
              }
              key={i}
              data-award-row={step === 2 ? i : undefined}
            >
              {step === 2 && (
                <button
                  type="button"
                  className="awardGrip"
                  aria-label={`${i + 1}번 시상 부문 순서 변경`}
                  onPointerDown={(e) => {
                    if (e.button !== 0) return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setDragging(i);
                    setDropTarget(i);
                  }}
                  onPointerMove={(e) => {
                    if (e.currentTarget.hasPointerCapture(e.pointerId))
                      setDropTarget(targetAt(e.clientX, e.clientY));
                  }}
                  onPointerUp={(e) => {
                    const target = targetAt(e.clientX, e.clientY);
                    if (target !== null) moveAward(i, target);
                    setDragging(null);
                    setDropTarget(null);
                  }}
                  onPointerCancel={() => {
                    setDragging(null);
                    setDropTarget(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                      e.preventDefault();
                      moveAward(i, i + (e.key === "ArrowUp" ? -1 : 1));
                    }
                  }}
                >
                  <GripVertical size={18} />
                </button>
              )}
              <b className="wizardIndex">{i + 1}</b>
              <input
                aria-label={label + (i + 1)}
                maxLength={step === 1 ? 14 : 24}
                placeholder={
                  step === 1 && !i ? "내 이름 (주최자)" : label + " 이름"
                }
                value={v}
                onChange={(e) =>
                  set(items.map((x, j) => (j === i ? e.target.value : x)))
                }
              />
              {step === 2 && (
                <div className="awardArrows">
                  <button
                    type="button"
                    aria-label={`${i + 1}번 위로`}
                    disabled={i === 0}
                    onClick={() => moveAward(i, i - 1)}
                  >
                    <ChevronUp size={16} />
                  </button>
                  <button
                    type="button"
                    aria-label={`${i + 1}번 아래로`}
                    disabled={i === items.length - 1}
                    onClick={() => moveAward(i, i + 1)}
                  >
                    <ChevronDown size={16} />
                  </button>
                </div>
              )}
              <B
                variant="ghost"
                className="wizardDelete"
                aria-label="삭제"
                disabled={items.length <= min || (step === 1 && !i)}
                onClick={() => set(items.filter((_, j) => i !== j))}
              >
                <Trash2 />
              </B>
            </div>
          ))}
          <div
            className={
              "wizardRow wizardAddRow" + (step === 2 ? " awardRow" : "")
            }
          >
            <span className="wizardIndex" aria-hidden="true">
              {items.length < max ? items.length + 1 : ""}
            </span>
            <B
              variant="outline"
              className="wizardAdd"
              disabled={items.length === max}
              onClick={() => set([...items, ""])}
            >
              <Plus />
              {label} 추가
            </B>
          </div>
          {step === 2 && (
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                checked={contributeAwards}
                onChange={(e) => setContributeAwards(e.target.checked)}
              />
              <span>
                작성한 상 이름을 익명 추천에 활용하도록 허용합니다. (선택)
              </span>
            </label>
          )}
          {new Set(cleaned).size < items.length && cleaned.every(Boolean) && (
            <p>중복된 이름을 수정해 주세요.</p>
          )}
        </>
      )}
      <nav>
        <B
          variant="ghost"
          onClick={() => (step ? S(step - 1) : location.assign("/"))}
        >
          이전
        </B>
        <B
          disabled={
            !step
              ? !title.trim() || !(Date.parse(date) > Date.now())
              : !cleaned.every(Boolean) ||
                new Set(cleaned).size !== items.length
          }
          onClick={() =>
            step < 2
              ? S(step + 1)
              : send("create", {
                  names: names.map((n) => n.trim()),
                  awards: cleaned,
                  self,
                  contributeAwards,
                  notice,
                  title: title.trim(),
                  deadline: Date.parse(date),
                })
          }
        >
          {step === 2 ? "시상식 열기" : "다음"}
          <ArrowRight />
        </B>
      </nav>
    </>
  );
}

function Notice({ text }: { text: string }) {
  return (
    <div className="hostNotice">
      <strong>주최자 안내</strong>
      <p>{text}</p>
    </div>
  );
}

function Lobby({ r, vote, send }: { r: View; vote: () => void; send: Send }) {
  const [copied, C] = useState(""),
    [now, U] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => U(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const secs = Math.max(0, Math.ceil((r.deadline - now) / 1000));
  async function copy(code = "") {
    const link =
      location.origin +
      location.pathname +
      "?room=" +
      new URLSearchParams(location.search).get("room") +
      "&invite=1" +
      (code ? "#" + code : "");
    try {
      await navigator.clipboard.writeText(link);
      C(link);
      setTimeout(() => C(""), 2000);
    } catch {
      prompt("링크 복사", link);
    }
  }
  return (
    <>
      <div className="lobbyHeading">
        <b>
          {r.closed ? "VOTING CLOSED" : "WAITING ROOM"}　·　{r.names[r.me]} 님
        </b>
        <h2>{r.title}</h2>
      </div>
      <div className="votingFocus">
        {r.closed ? (
          <>
            <div className="countdownCaption">투표가 마감되었습니다</div>
            <h3>시상식 준비 중</h3>
            <p>주최자가 시작하면 무대가 열립니다.</p>
            {!r.me && (
              <B className="votePrimary" onClick={() => send("advance", -1)}>
                시상식 시작
                <Play />
              </B>
            )}
          </>
        ) : (
          <>
            <div className="countdownCaption">투표 마감까지 남은 시간</div>
            <div
              className="lobbyCountdown"
              role="timer"
              aria-label="투표 마감까지 남은 시간"
            >
              {[
                { value: Math.floor(secs / 3600), label: "시간" },
                { value: Math.floor(secs / 60) % 60, label: "분" },
                { value: secs % 60, label: "초" },
              ].map((part, index) => (
                <div className="countdownUnit" key={part.label}>
                  {index > 0 && (
                    <span className="countdownColon" aria-hidden="true">
                      :
                    </span>
                  )}
                  <strong>{String(part.value).padStart(2, "0")}</strong>
                  <small>{part.label}</small>
                </div>
              ))}
            </div>
            <B className="votePrimary" onClick={vote}>
              {r.mine ? "제출 완료 · 투표 수정" : "투표하기"}
              <ArrowRight />
            </B>
            <small className="voteHint">
              {r.mine
                ? "마감 전까지 투표를 수정할 수 있어요."
                : `${r.awards.length}개 부문 · 마감 전까지 투표할 수 있어요.`}
            </small>
          </>
        )}
        <div className="voteProgress">
          <span>투표 현황</span>
          <strong>
            {r.submitted.filter(Boolean).length} / {r.names.length}명
          </strong>
          <div
            role="progressbar"
            aria-label="투표 완료 인원"
            aria-valuemin={0}
            aria-valuemax={r.names.length}
            aria-valuenow={r.submitted.filter(Boolean).length}
          >
            <span
              style={{
                width:
                  (100 * r.submitted.filter(Boolean).length) / r.names.length +
                  "%",
              }}
            />
          </div>
        </div>
      </div>
      {r.notice && <Notice text={r.notice} />}
      {r.me === 0 && <NoticeEditor r={r} send={send} />}
      <div className="lobbySecondary">
        <h3>참가자</h3>
        <B variant="ghost" className="h-9 px-2" onClick={() => copy()}>
          <Copy />
          공용 링크
        </B>
      </div>
      {!r.me && (
        <p>
          개인 링크는 각자에게 따로 보내세요. 개인 링크는 코드 입력 없이 이름만
          확인하면 됩니다.
        </p>
      )}
      <p className="text-sm">
        카메라를 눌러 {r.me ? "내" : "참가자"} 사진을 등록하세요. 사진은 이 방의
        투표와 시상 화면에 표시됩니다.
      </p>
      {r.names.map((n, i) => (
        <div
          key={n}
          className="flex justify-between items-center border-b border-white/10 py-3"
        >
          <div className="flex gap-3 items-center mr-2">
            {r.me === 0 || r.me === i ? (
              <PhotoEditor
                r={r}
                index={i}
                save={(image) => send("photo", { image, index: i })}
              />
            ) : (
              <Portrait r={r} name={n} />
            )}
            <span>
              {n}
              {!i ? " · 주최자" : ""}
            </span>
          </div>
          {!r.me && i > 0 && !r.closed && !r.submitted[i] && !r.codes[i] ? (
            <div className="flex flex-col items-end gap-1 shrink-0">
              <b>대기 중</b>
              <B
                variant="outline"
                className="h-9 px-3"
                onClick={() => {
                  if (
                    confirm(
                      n +
                        " 님의 이전 초대를 해제하고 새 개인 링크를 발급할까요?",
                    )
                  )
                    void send("reinvite", i);
                }}
              >
                링크 재발급
              </B>
            </div>
          ) : r.codes[i] ? (
            <details>
              <summary>개인 초대 · 링크 복사</summary>
              <small>{r.codes[i]}</small>
              <B variant="ghost" onClick={() => copy(r.codes[i])}>
                <Copy />
                개인 링크
              </B>
            </details>
          ) : (
            <b>
              {r.submitted[i] ? "제출 완료" : r.closed ? "미제출" : "대기 중"}
            </b>
          )}
        </div>
      ))}
      <button
        className="switchSeat lobbySwitch"
        onClick={() => {
          const id = new URLSearchParams(location.search).get("room");
          sessionStorage.removeItem("recent");
          sessionStorage.removeItem("seat-" + id);
          location.replace("/?room=" + id + "&invite=1");
        }}
      >
        공용 기기 · 다른 참가자로 전환
      </button>
      {copied && (
        <div className="toast" role="status">
          링크를 복사했습니다.
        </div>
      )}
    </>
  );
}

function NoticeEditor({ r, send }: { r: View; send: Send }) {
  const [editing, setEditing] = useState(false),
    [text, setText] = useState(r.notice);
  return editing ? (
    <div>
      <label>
        주최자 안내문
        <textarea
          maxLength={500}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <B
        onClick={async () => {
          await send("notice", text);
          setEditing(false);
        }}
      >
        안내문 저장
      </B>
      <B variant="ghost" onClick={() => setEditing(false)}>
        취소
      </B>
    </div>
  ) : (
    <button
      className="switchSeat"
      onClick={() => {
        setText(r.notice);
        setEditing(true);
      }}
    >
      {r.notice ? "안내문 수정" : "안내문 추가"}
    </button>
  );
}

function Vote({ r, send, back }: { r: View; send: Send; back: () => void }) {
  const [i, I] = useState(0),
    [ballot, V] = useState<Ballot>(
      r.mine || r.awards.map(() => ({ pick: -1, reason: "" })),
    );
  const v = ballot[i];
  function update(item: Ballot[number]) {
    V(ballot.map((x, j) => (j === i ? item : x)));
  }
  return (
    <>
      <b>
        VOTE　/　{i + 1} — {ballot.length}
      </b>
      <h2 className="awardTitle">{r.awards[i]}</h2>
      <b>{r.names[r.me]} 님의 투표</b>
      <p>가장 잘 어울리는 한 사람을 선택하세요.</p>
      <div className="grid grid-cols-2 gap-2">
        {r.names.map((name, j) =>
          r.self || j !== r.me ? (
            <B
              key={name}
              className="whitespace-normal h-auto min-h-12"
              aria-pressed={j === v.pick}
              variant={j === v.pick ? "default" : "outline"}
              onClick={() => update({ ...v, pick: j })}
            >
              <Portrait r={r} name={name} />
              {name}
            </B>
          ) : null,
        )}
      </div>
      <label>
        추천 이유 (선택) · 수상 시 익명 공개
        <textarea
          maxLength={120}
          value={v.reason}
          onChange={(e) => update({ ...v, reason: e.target.value })}
        />
      </label>
      <nav>
        <B variant="ghost" onClick={() => (i ? I(i - 1) : back())}>
          이전
        </B>
        <B
          disabled={v.pick < 0}
          onClick={() =>
            i === ballot.length - 1
              ? send("vote", { version: r.ballotVersion, ballot })
              : I(i + 1)
          }
        >
          {i === ballot.length - 1 ? "투표 제출" : "다음"}
        </B>
      </nav>
    </>
  );
}
