export type Format = "PNG" | "PDF" | "피드" | "스토리";
function png(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((ok, fail) =>
    canvas.toBlob(
      (blob) => (blob ? ok(blob) : fail(Error("PNG 변환 실패"))),
      "image/png",
    ),
  );
}
export async function renderArtwork(
  title: string,
  award: string,
  name: string,
  date: string,
  results?: { award: string; names: string[] }[],
) {
  const poster = !!results;
  const canvas = document.createElement("canvas");
  const w = (canvas.width = poster ? 1080 : 2480),
    h = (canvas.height = poster ? 1920 : 3508);
  const g = canvas.getContext("2d")!;
  const gold = poster ? "#ffda88" : "#946323",
    ink = poster ? "#fff9e8" : "#2a1a12";
  const dedication = "위 사람에게 이 상을 수여합니다.";
  const text =
    title +
    award +
    name +
    date +
    "상장" +
    dedication +
    "OUR AWARDS" +
    JSON.stringify(results || []);
  await Promise.all([
    document.fonts.load('700 50px "Noto Serif KR"', text),
    document.fonts.load('700 50px "Paperlogy"', text),
    document.fonts.load('800 50px "Paperlogy"', "OUR AWARDS"),
    document.fonts.load('700 50px "Noto Sans KR Variable"', text),
  ]).catch(() => {});
  function line(
    text: string,
    y: number,
    size: number,
    color = ink,
    style: "display" | "logo" | "classic" = poster ? "display" : "classic",
  ) {
    g.fillStyle = color;
    const family =
      style === "classic"
        ? '"Noto Serif KR", serif'
        : '"Paperlogy", "Noto Sans KR Variable", sans-serif';
    g.font = (style === "logo" ? "800 " : "700 ") + w * size + "px " + family;
    g.fillText(text, w / 2, h * y, w * 0.79);
  }
  g.textAlign = "center";
  g.fillStyle = poster ? "#100907" : "#fffaee";
  g.fillRect(0, 0, w, h);
  if (poster) {
    const img = new Image();
    img.src = "/ceremony.webp";
    await img.decode();
    g.drawImage(img, 0, 0, w, w * 0.563);
  }
  for (const m of [0.039, 0.05]) {
    g.lineWidth = w * (m === 0.039 ? 0.004 : 0.0015);
    g.strokeStyle = gold;
    g.strokeRect(w * m, w * m, w * (1 - 2 * m), h - 2 * w * m);
  }
  if (results) {
    line("O U R   A W A R D S", 0.32, 0.032, gold, "logo");
    line(title, 0.38, 0.05);
    const groups = results.map(({ award, names }) => ({
      award,
      rows: Array.from({ length: Math.ceil(names.length / 3) }, (_, row) =>
        names.slice(row * 3, row * 3 + 3).join(" · "),
      ),
    }));
    const totalRows = groups.reduce((sum, group) => sum + group.rows.length, 0);
    const available = 0.465;
    const scale = Math.min(
      1,
      available /
        (groups.length * 0.032 +
          totalRows * 0.027 +
          Math.max(0, groups.length - 1) * 0.022),
    );
    const rowHeight = 0.027 * scale;
    const groupGap = Math.min(
      0.055,
      Math.max(
        0.012 * scale,
        (available - (groups.length * 0.032 + totalRows * 0.027) * scale) /
          Math.max(1, groups.length - 1),
      ),
    );
    let position = 0.455;
    for (const group of groups) {
      line(group.award, position, 0.026 * scale, gold);
      position += 0.032 * scale;
      for (const names of group.rows) {
        line(names, position, 0.037 * scale);
        position += rowHeight;
      }
      position += groupGap;
    }
  } else {
    const metal = g.createLinearGradient(0, 0, w, 0);
    ["#85531a", "#d6a448", "#98611c", "#dbaf5f", "#865217"].forEach((c, i) =>
      metal.addColorStop(i / 4, c),
    );
    g.fillStyle = metal;
    g.strokeStyle = metal;
    for (const dx of [1, -1])
      for (const dy of [1, -1]) {
        g.save();
        g.translate(dx === 1 ? 0 : w, dy === 1 ? 0 : h);
        g.scale(dx, dy);
        g.lineWidth = 7;
        g.strokeRect(98, 98, 130, 130);
        g.fillRect(125, 125, 75, 75);
        g.beginPath();
        g.moveTo(125, 280);
        g.lineTo(280, 125);
        g.stroke();
        g.restore();
      }
    function crest(y: number, radius: number, points: number, ratio: number) {
      g.beginPath();
      for (let k = 0; k < points * 2; k++) {
        const t = (Math.PI * k) / points,
          r = radius * (k % 2 ? ratio : 1);
        g.lineTo(w / 2 + Math.sin(t) * r, y - Math.cos(t) * r);
      }
      g.closePath();
      g.fill();
    }
    crest(h * 0.117, 109, 5, 0.46);
    for (const side of [-1, 1]) {
      g.save();
      g.translate(w / 2, h * 0.117);
      g.scale(side, 1);
      for (let k = 0; k < 8; k++) {
        const t = 0.18 + k * 0.202;
        g.beginPath();
        g.ellipse(
          170 * Math.sin(t),
          133 * Math.cos(t),
          31,
          12,
          -t - 0.47,
          0,
          2 * Math.PI,
        );
        g.fill();
      }
      g.restore();
    }
    line("O U R   A W A R D S", 0.197, 0.029, gold, "logo");
    line("상　장", 0.325, 0.118);
    line(award, 0.432, 0.062, gold, "display");
    line(name, 0.561, 0.096, ink, "display");
    g.fillStyle = metal;
    g.fillRect(w * 0.28, h * 0.597, w * 0.44, 4);
    line(dedication, 0.672, 0.042);
    line(date, 0.763, 0.032, gold);
    line(title, 0.829, 0.043);
    g.fillStyle = "#922622";
    crest(h * 0.905, 119, 36, 0.94);
    g.strokeStyle = "#f8d68d";
    g.lineWidth = 4;
    g.beginPath();
    g.arc(w / 2, h * 0.905, 95, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = "#ffe1a4";
    crest(h * 0.905, 68, 5, 0.47);
  }
  return png(canvas);
}
export async function convert(art: Blob, format: Format) {
  if (format === "PNG") return art;
  if (format === "PDF") {
    const { PDFDocument } = await import("pdf-lib");
    const doc = await PDFDocument.create(),
      page = doc.addPage([595.28, 841.89]);
    page.drawImage(await doc.embedPng(await art.arrayBuffer()), {
      x: 0,
      y: 0,
      ...page.getSize(),
    });
    return new Blob([new Uint8Array(await doc.save())], {
      type: "application/pdf",
    });
  }
  const img = await createImageBitmap(art);
  const c = document.createElement("canvas"),
    w = (c.width = 1080),
    h = (c.height = format === "피드" ? 1350 : 1920);
  const g = c.getContext("2d")!,
    scale = Math.min(w / img.width, h / img.height),
    dw = img.width * scale,
    dh = img.height * scale;
  g.fillStyle = "#fffaee";
  g.fillRect(0, 0, w, h);
  g.imageSmoothingQuality = "high";
  g.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
  img.close();
  return png(c);
}
