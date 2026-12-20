import { useState, useRef, useEffect } from "react";
import { Download, Share2, ZoomIn, X, Copy, Check } from "lucide-react";
import { View } from "@/lib/game";
import { convert, renderArtwork, Format } from "@/lib/certificate";
import { db } from "@/lib/client";
import { Button as B } from "./ui/button";

export default function Exports({ r, i }: { r: View; i: number }) {
  const [name, setName] = useState(r.results[i]?.winners[0] || "");
  const [open, setOpen] = useState(false);
  const poster = i < 0;
  const winners = r.results[i]?.winners || [];
  return (
    <>
      {poster && (
        <B
          className="mt-4"
          variant="outline"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
        >
          {open ? "포스터 닫기" : "전체 수상 포스터 보기"}
        </B>
      )}
      {winners.length > 1 && (
        <div className="recipients" role="group" aria-label="공동 수상자">
          {winners.map((n) => (
            <B
              key={n}
              variant={n === name ? "default" : "outline"}
              aria-pressed={n === name}
              onClick={() => setName(n)}
            >
              {n}
            </B>
          ))}
        </div>
      )}
      {(!poster || open) && (
        <Artwork key={i + "-" + name} r={r} i={i} name={name} />
      )}
    </>
  );
}
function Artwork({ r, i, name }: { r: View; i: number; name: string }) {
  const [art, setArt] = useState<{ blob: Blob; url: string }>();
  const [error, setError] = useState(""),
    [busy, S] = useState(false),
    [link, U] = useState(""),
    [copied, C] = useState(false),
    [retry, R] = useState(0);
  const zoom = useRef<HTMLDialogElement>(null),
    save = useRef<HTMLDialogElement>(null);
  const poster = i < 0;
  const label = poster
    ? "전체 수상 포스터"
    : name + " · " + r.awards[i] + " 상장";
  // The award and locked results stay fixed even as Realtime refreshes the room.
  const [snapshot] = useState(r);
  useEffect(() => {
    let alive = true,
      url = "";
    const date = new Date(
      snapshot.closed === 1 ? Date.now() : snapshot.closed,
    ).toLocaleDateString("ko-KR", {
      timeZone: "Asia/Seoul",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    renderArtwork(
      snapshot.title,
      snapshot.awards[i] || "",
      name,
      date,
      poster
        ? snapshot.awards.map((award, k) => ({
            award,
            names: snapshot.results[k]!.winners,
          }))
        : undefined,
    )
      .then((blob) => {
        if (alive) {
          url = URL.createObjectURL(blob);
          setArt({ blob, url });
        }
      })
      .catch(() => {
        if (alive) setError("미리보기를 만들 수 없습니다.");
      });
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [snapshot, name, i, poster, retry]);
  async function output(format: Format, share = false) {
    if (!art) return;
    S(true);
    setError("");
    try {
      const blob =
        format === "PNG" ? art.blob : await convert(art.blob, format);
      const file = new File(
        [blob],
        label + "-" + format + (format === "PDF" ? ".pdf" : ".png"),
        { type: blob.type },
      );
      if (share) {
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file] });
          return;
        }
        if (db && r.closed !== 1) {
          if (link) {
            U("");
            C(false);
            return;
          }
          const user = (await db.auth.getUser()).data.user;
          if (!user) throw Error();
          const path = user.id + "/" + crypto.randomUUID() + ".png",
            bucket = db.storage.from("awards");
          if ((await bucket.upload(path, file)).error) throw Error();
          const { data } = await bucket.createSignedUrl(path, 86400);
          if (!data) throw Error();
          U(data.signedUrl);
          return;
        }
        if (
          navigator.clipboard?.write &&
          typeof ClipboardItem !== "undefined"
        ) {
          await navigator.clipboard.write([
            new ClipboardItem({ "image/png": blob }),
          ]);
          C(true);
          return;
        }
        throw Error();
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(file);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    } catch (e) {
      if ((e as Error).name !== "AbortError")
        setError(
          share
            ? "공유할 수 없습니다. 이미지를 저장한 후 공유해 주세요."
            : "저장에 실패했습니다. 다시 시도해 주세요.",
        );
    } finally {
      S(false);
    }
  }
  if (!art)
    return error ? (
      <B
        variant="outline"
        onClick={() => {
          setError("");
          R(retry + 1);
        }}
      >
        미리보기 다시 시도
      </B>
    ) : (
      <div className="artLoading" role="status">
        미리보기를 준비하고 있어요…
      </div>
    );
  return (
    <div className="artwork">
      <button
        className="proof"
        aria-label={label + " 확대"}
        onClick={() => zoom.current?.showModal()}
      >
        <img src={art.url} alt={label} />
        <ZoomIn />
      </button>
      <dialog
        className="enlarged"
        ref={zoom}
        aria-label={label}
        onClick={() => zoom.current?.close()}
      >
        <button aria-label="확대 닫기">
          <X />
        </button>
        <img alt={label} src={art.url} />
      </dialog>
      <div className="artActions">
        <B
          disabled={busy}
          variant="outline"
          onClick={() => (poster ? output("PNG") : save.current?.showModal())}
        >
          <Download />
          저장
        </B>
        <B
          disabled={busy}
          variant="outline"
          onClick={() => output("PNG", true)}
        >
          <Share2 />
          {link ? "링크 닫기" : "공유"}
        </B>
      </div>
      <dialog ref={save} aria-label="상장 저장" className="saveFormats">
        <button
          aria-label="닫기"
          className="float-right"
          onClick={() => save.current?.close()}
        >
          <X />
        </button>
        <strong>상장 저장</strong>
        {(["PNG", "PDF", "피드", "스토리"] as const).map((format, k) => (
          <B
            variant="outline"
            key={format}
            onClick={() => {
              save.current?.close();
              void output(format);
            }}
          >
            <span>{format}</span>
            <small>
              {
                [
                  "원본 이미지 · 2480 × 3508",
                  "A4 인쇄용",
                  "1080 × 1350",
                  "1080 × 1920",
                ][k]
              }
            </small>
          </B>
        ))}
        <small>피드와 스토리는 상장 바깥에 여백이 추가됩니다.</small>
      </dialog>
      {link && (
        <div className="shareLink">
          <input
            aria-label="24시간 공유 링크"
            readOnly
            onFocus={(e) => e.target.select()}
            value={link}
          />
          <B
            variant="outline"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link);
                C(true);
              } catch {
                prompt("링크 복사", link);
              }
            }}
          >
            {copied ? <Check /> : <Copy />}링크 복사
          </B>
          <small>24시간 동안 유효합니다.</small>
        </div>
      )}
      {copied && (
        <small role="status">{link ? "링크" : "이미지"}를 복사했습니다.</small>
      )}
      {error && <small role="alert">{error}</small>}
    </div>
  );
}
