import { useState } from "react";
import { Camera } from "lucide-react";

import { View } from "@/lib/game";

export function Portrait({ r, name }: { r: View; name: string }) {
  const rosterIndex = r.names.indexOf(name);
  const src = r.photos[rosterIndex];
  if (!src) return null;
  const index = src?.startsWith("preview-") ? Number(src.slice(8)) : -1;
  return (
    <span
      className="portrait"
      aria-hidden="true"
      style={
        index >= 0
          ? {
              backgroundImage: "url(/cast.png)",
              backgroundSize: "300% 200%",
              backgroundPosition:
                (index % 3) * 50 + "% " + Math.floor(index / 3) * 100 + "%",
            }
          : {}
      }
    >
      {index >= 0 ? null : src ? <img alt="" src={src} /> : null}
    </span>
  );
}

export function PhotoEditor({
  r,
  index,
  save,
}: {
  r: View;
  index: number;
  save: (image: string) => Promise<void>;
}) {
  const [busy, S] = useState(false);
  const name = r.names[index];
  async function choose(file: File) {
    S(true);
    try {
      if (
        file.size > 15 * 1024 * 1024 ||
        !/^image\/(png|jpeg|webp)$/.test(file.type)
      )
        throw Error();
      const img = await createImageBitmap(file);
      const edge = Math.min(img.width, img.height);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 384;
      canvas
        .getContext("2d")!
        .drawImage(
          img,
          (img.width - edge) / 2,
          (img.height - edge) / 2,
          edge,
          edge,
          0,
          0,
          384,
          384,
        );
      img.close();
      await save(canvas.toDataURL("image/png"));
    } catch {
      alert("15MB 이하의 JPG, PNG, WebP 사진을 선택하세요.");
    } finally {
      S(false);
    }
  }
  return (
    <div className="photoEdit">
      <label>
        {r.photos[index] ? (
          <Portrait r={r} name={name} />
        ) : (
          <span className="photoPlaceholder">
            <Camera size={20} />
          </span>
        )}
        <Camera size={15} />
        <input
          type="file"
          className="sr-only"
          accept="image/jpeg,image/png,image/webp"
          aria-label={name + " 사진 등록"}
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void choose(file);
          }}
        />
      </label>
      {busy
        ? "저장 중"
        : r.photos[index] && (
            <button onClick={() => save("")} aria-label={name + " 사진 삭제"}>
              삭제
            </button>
          )}
    </div>
  );
}
