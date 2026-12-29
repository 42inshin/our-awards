import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Trophy, ArrowRight, RotateCcw } from "lucide-react";
import { end, View } from "@/lib/game";
import { Button as B } from "./ui/button";
import { Portrait } from "./portrait";
import Exports from "./exports";
import { Particles, WinnerBurst } from "./particles";

import { cue } from "@/lib/music";
export default function Stage({
  room: r,
  audio,
  demo,
  advance,
  busy,
}: {
  room: View;
  audio?: AudioContext;
  demo: boolean;
  advance: () => void;
  busy: boolean;
}) {
  const [local, L] = useState<number | null>(demo ? 0 : null),
    [hold, H] = useState(-1);
  const step = local ?? r.step,
    done = step === end(r),
    i = Math.floor((step - 1) / 5),
    p = (step - 1) % 5,
    a = r.results[i],
    motionOff = useReducedMotion();
  const [opened, setOpened] = useState(-1);
  const [replayFocus, F] = useState(0);
  const focus = local === null ? r.spotlight : replayFocus;
  const count = local === null ? r.count : (a?.nominees.length ?? 0);
  const more = p === 1 && focus + 1 < count;
  const name = a?.nominees[focus];
  const moment = step * 10 + (p === 1 ? focus : 0);
  const control = local !== null || r.me === 0;
  useEffect(() => {
    if (!step || done) return;
    const timer = setTimeout(
      () => H(moment),
      motionOff ? 0 : p === 2 ? 4050 : p === 1 ? 1300 : 450,
    );
    return () => clearTimeout(timer);
  }, [step, motionOff, done, p, moment]);
  const last = i === r.awards.length - 1;
  useEffect(() => {
    if (audio && !done && step === 0) return cue(audio, "opening");
  }, [audio, done, step]);
  useEffect(() => {
    if (audio && !done && step > 0 && (p === 0 || p === 2 || p === 3))
      return cue(
        audio,
        p === 0 ? "intro" : p === 2 ? "roll" : last ? "grand" : "fanfare",
      );
  }, [audio, step, p, done, last]);
  // 진행 중에 피날레에 도달했을 때만 재생 (새로고침으로 이미 끝난 방에 들어오면 무음)
  const live = useRef(false);
  useEffect(() => {
    if (!done) {
      live.current = true;
      return;
    }
    if (audio && live.current) return cue(audio, "finale");
  }, [audio, done]);
  const labels = [
    "후보 소개",
    more ? "다음 후보" : "발표 준비",
    "수상자 공개",
    "상장 수여",
    i === r.awards.length - 1 ? "피날레" : "다음 부문",
  ];
  return (
    <main
      className={
        "stage " +
        (!done && step
          ? ["intro", "solo", "suspense", "winner", "certificate"][p]
          : "")
      }
    >
      <div className="ambient-light" aria-hidden="true" />
      <Particles
        intensity={
          done ? "ceremony" : p === 2 ? "reveal" : step ? "ceremony" : "ambient"
        }
      />
      {step > 0 && !done && p >= 1 && p <= 3 && (
        <div className="lighting" aria-hidden="true">
          <div />
          <div />
        </div>
      )}
      {!step &&
        !motionOff &&
        [1, -1].map((k) => (
          <motion.div
            key={k}
            className="curtain"
            style={k === 1 ? { right: 0 } : { left: 0 }}
            initial={{ x: 0 }}
            animate={{ x: 110 * k + "%" }}
            transition={{ duration: 1.45, ease: [0.65, 0, 0.35, 1] }}
          />
        ))}
      <div className="screen">
        <b>
          {demo
            ? "PREVIEW · 미리보기"
            : local !== null
              ? "REPLAY"
              : done
                ? "FINALE"
                : "● LIVE"}
          　 /　
          {!step || done ? "OUR AWARDS" : i + 1 + " OF " + r.awards.length}
        </b>
        <motion.div
          key={step}
          aria-live="polite"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: motionOff ? 0 : 0.6 }}
        >
          {done ? (
            <>
              <h2>영광의 수상자들</h2>
              {!r.results[0]?.winners.length ? (
                <p>제출된 투표가 없습니다.</p>
              ) : (
                <>
                  {r.awards.map((title, k) => (
                    <div className="credits" key={title}>
                      <b>{title}</b>
                      <p>{r.results[k]?.winners.join(" · ")}</p>
                      <B
                        variant="outline"
                        aria-expanded={opened === k}
                        onClick={() => setOpened(opened === k ? -1 : k)}
                      >
                        {opened === k ? "상장 닫기" : "상장 보기"}
                      </B>
                      {opened === k && <Exports r={r} i={k} />}
                    </div>
                  ))}
                  <Exports r={r} i={-1} />
                </>
              )}
            </>
          ) : !step ? (
            <>
              <div className="eyebrow">THE GRAND OPENING</div>
              <h2>{r.title}</h2>
              <p>오늘의 주인공을 소개합니다.</p>
            </>
          ) : (
            <>
              {p !== 4 && <h2>{r.awards[i]}</h2>}
              {p === 0 ? (
                <p>이 상의 주인공은 누구일까요?</p>
              ) : p === 1 ? (
                name && (
                  <motion.div
                    className={
                      "feature" +
                      (!r.photos[r.names.indexOf(name)] ? " nameOnly" : "")
                    }
                    key={name}
                    initial={
                      motionOff
                        ? false
                        : { opacity: 0, scale: 0.88, filter: "blur(10px)" }
                    }
                    animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
                    transition={{ duration: 0.75 }}
                  >
                    {r.photos[r.names.indexOf(name)] && (
                      <div className="frame">
                        <Portrait r={r} name={name} />
                      </div>
                    )}
                    <div className="caption">
                      <b>
                        NOMINEE　0{focus + 1} / 0{count}
                      </b>
                      <h3>{name}</h3>
                      <div className="markers">
                        {Array.from({ length: count }, (_, k) => (
                          <span className={k === focus ? "lit" : ""} key={k} />
                        ))}
                      </div>
                    </div>
                  </motion.div>
                )
              ) : p === 2 ? (
                <>
                  <div className="lineup">
                    {a?.nominees.map((n) => (
                      <div
                        key={n}
                        className={
                          r.photos[r.names.indexOf(n)] ? "" : "nameCard"
                        }
                      >
                        <Portrait r={r} name={n} />
                        <strong>{n}</strong>
                      </div>
                    ))}
                  </div>
                  <p>영예의 수상자는…</p>
                  <div className="roll" aria-hidden="true">
                    <span />
                  </div>
                </>
              ) : p === 3 ? (
                <>
                  <div className="winnerFocus">
                    {!motionOff && !!a?.winners.length && <WinnerBurst />}
                    <div
                      className="laureates"
                      hidden={
                        !a?.winners.some((n) => r.photos[r.names.indexOf(n)])
                      }
                    >
                      {a?.winners.map((n) => (
                        <Portrait key={n} r={r} name={n} />
                      ))}
                    </div>
                    <Trophy className="mx-auto size-10 mb-1 text-amber-300" />
                    <b>
                      {(a?.winners.length || 0) > 1 ? "공동 수상" : "WINNER"}
                    </b>
                    <h2>{a?.winners.join(" · ")}</h2>
                  </div>
                  {Array.from(new Set(a?.messages)).map((m, k) => (
                    <p key={k}>“{m}”</p>
                  ))}
                </>
              ) : (
                <Exports r={r} i={i} />
              )}
            </>
          )}
        </motion.div>
        <nav>
          {done ? (
            <>
              {!!r.results[0]?.winners.length && (
                <B onClick={() => L(0)}>
                  <RotateCcw />
                  다시 보기
                </B>
              )}
              <B variant="outline" asChild>
                <a href="/">홈으로</a>
              </B>
            </>
          ) : control ? (
            <B
              disabled={busy || (!!step && hold !== moment)}
              onClick={() => {
                if (local === null) return advance();
                if (more) F(focus + 1);
                else {
                  F(0);
                  L(step + 1);
                }
              }}
            >
              {step ? labels[p] : "첫 번째 부문"}
              <ArrowRight />
            </B>
          ) : (
            <p>주최자가 진행 중입니다</p>
          )}
        </nav>
      </div>
      {!motionOff &&
        !done &&
        p === 3 &&
        Array.from({ length: 68 }, (_, k) => (
          <motion.i
            key={k}
            style={{
              left: ((k * 37) % 100) + "%",
              background: ["#fff2b6", "#ce8817", "#a22221"][k % 3],
            }}
            initial={{ y: -50 }}
            animate={{ y: "110vh", rotate: 650 + k * 10, x: Math.sin(k) * 100 }}
            transition={{ duration: 2 + (k % 4), delay: (k % 9) * 0.15 }}
          />
        ))}
    </main>
  );
}
