import { readFile } from "node:fs/promises";
import { test, expect, Page } from "@playwright/test";
test("three sessions, reveal, downloads and replay", async ({
  browser,
  page,
}) => {
  const click = (p: Page, name: string) =>
    p.getByText(name, { exact: true }).first().click();
  let signals = 0;
  const watch = (p: Page) =>
    p.on("websocket", (ws) =>
      ws.on("framereceived", (e) => {
        if (
          String(e.payload).includes("postgres_changes") &&
          String(e.payload).includes("award_ticks")
        )
          signals++;
      }),
    );
  watch(page);
  page.setDefaultTimeout(12000);
  await page.goto("/");
  const persistent = !(await page.getByText(/로컬 데모/).count());
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "/private/tmp/oa-wide.jpg" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "/private/tmp/oa-phone.jpg" });
  await click(page, "시상식 만들기");
  await page
    .getByLabel("주최자 안내문 (선택)")
    .fill("오늘 모두 즐겁게 참여해 주세요.");
  await click(page, "다음");
  for (let i = 1; i <= 3; i++)
    await page.getByLabel("참가자" + i).fill("테스트" + i);
  await click(page, "다음");
  for (let i = 0; i < 2; i++) await page.getByLabel("삭제").last().click();
  await click(page, "시상식 열기");
  await expect(page.locator("summary")).toHaveCount(2, { timeout: 20000 });
  const codes = await page.locator("details small").allTextContents();
  const guests = await Promise.all(
    codes.map(async (code) => {
      const p = await page.context().newPage();
      watch(p);
      await p.goto(page.url() + "&invite=1#" + code);
      await expect(
        p.getByText("오늘 모두 즐겁게 참여해 주세요."),
      ).toBeVisible();
      await click(p, "입장하기");
      await expect(p.getByText("투표하기")).toBeVisible({ timeout: 15000 });
      await p.setViewportSize({ width: 390, height: 844 });
      const cta = p.getByRole("button", { name: "투표하기", exact: true });
      const box = (await cta.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(60);
      expect(box.y + box.height).toBeLessThan(640);
      await expect(p.getByRole("timer")).toBeVisible();
      await p.screenshot({ path: "/private/tmp/oa-guest-lobby.jpg" });

      return p;
    }),
  );
  for (const [i, p] of guests.entries())
    await expect(
      p.getByText(new RegExp("테스트" + (i + 2) + " 님")),
    ).toBeVisible();
  const shared = guests[0];
  await shared.goto(page.url() + "#" + codes[1]);
  await expect(
    shared.getByRole("heading", { name: /테스트3 님/ }),
  ).toBeVisible();
  await click(shared, "입장하기");
  await expect(
    shared.locator("b").filter({ hasText: /테스트3 님/ }),
  ).toBeVisible();
  await click(shared, "공용 기기 · 다른 참가자로 전환");
  await expect(shared.getByPlaceholder("개인 링크 또는 코드")).toBeVisible();
  await shared.goto(page.url() + "&invite=1#" + codes[0]);
  await click(shared, "입장하기");
  await expect(
    shared.locator("b").filter({ hasText: /테스트2 님/ }),
  ).toBeVisible();
  const reopened = await page.context().newPage();
  await reopened.goto("/?page=my");
  await expect(
    reopened.getByRole("heading", { name: /내가 만든 시상식/ }),
  ).toBeVisible();
  await expect(reopened.locator(".myRoomCard")).toHaveCount(3);
  await reopened.getByRole("button", { name: /테스트2 님/ }).click();
  await expect(
    reopened.locator("b").filter({ hasText: /테스트2 님/ }),
  ).toBeVisible();
  await reopened.close();
  await shared.reload();
  await expect(
    shared.locator("b").filter({ hasText: /테스트2 님/ }),
  ).toBeVisible();
  await expect(page.locator(".pixelAvatar")).toHaveCount(0);
  await expect(page.locator(".photoPlaceholder")).toHaveCount(3);
  await page.getByLabel("테스트1 사진 등록").setInputFiles("public/gala.png");
  await expect(shared.locator(".portrait img")).toHaveCount(1, {
    timeout: 12000,
  });
  await expect
    .poll(() =>
      shared
        .locator(".portrait img")
        .evaluate((img) => (img as HTMLImageElement).naturalWidth),
    )
    .toBe(384);
  await Promise.all(
    [page, ...guests].map(async (p, i) => {
      await click(p, "투표하기");
      await p
        .getByRole("button", { name: i ? "테스트1" : "테스트2", exact: true })
        .click();
      await p.locator("textarea").fill("고마워");
      await click(p, "투표 제출");
    }),
  );
  await expect(page.getByText("시상식 시작", { exact: true })).toBeVisible();
  const roomUrl = page.url();
  await page.goto("/?page=my");
  await expect(
    page.locator(".myRoomGroup").first().locator(".roomStatus.waiting"),
  ).toBeVisible();
  await page.goto(roomUrl);
  await page.setViewportSize({ width: 1440, height: 810 });
  for (const s of [
    "시상식 시작",
    "첫 번째 부문",
    "후보 소개",
    "다음 후보",
    "발표 준비",
    "수상자 공개",
  ]) {
    await click(page, s);
    if (s === "다음 후보") {
      await expect(page.locator(".nameOnly h3")).toHaveText("테스트2");
      await expect(page.locator(".nameOnly .portrait")).toHaveCount(0);
    }
  }
  await expect(guests[0].getByText("WINNER")).toBeVisible({ timeout: 10000 });
  await page.screenshot({ path: "/private/tmp/oa-stage.jpg" });
  await click(page, "상장 수여");
  const proof = page.locator(".proof img");
  await expect
    .poll(() => proof.evaluate((img) => (img as HTMLImageElement).naturalWidth))
    .toBe(2480);
  const shown = Buffer.from(
    await proof.evaluate(async (img) => {
      const file = await (await fetch((img as HTMLImageElement).src)).blob();
      return new Promise<string>((ok) => {
        const reader = new FileReader();
        reader.onload = () => ok(String(reader.result).split(",")[1]);
        reader.readAsDataURL(file);
      });
    }),
    "base64",
  );
  await proof.click();
  await expect(page.locator(".enlarged")).toBeVisible();
  await page.keyboard.press("Escape");
  for (const f of ["PDF", "PNG", "피드", "스토리"]) {
    await click(page, "저장");
    const [d] = await Promise.all([
      page.waitForEvent("download"),
      click(page, f),
    ]);
    expect(await d.failure()).toBeNull();
    if (f === "PNG")
      expect((await readFile(await d.path())).equals(shown)).toBe(true);
    await d.saveAs("/private/tmp/oa-" + f + (f === "PDF" ? ".pdf" : ".png"));
  }
  if (persistent && (await page.evaluate(() => !navigator.canShare))) {
    console.log("Realtime signals", signals);
    await click(page, "공유");
    const link = page.getByLabel("24시간 공유 링크");
    await expect(link).toBeVisible();
    const response = await page.request.get(await link.inputValue());
    expect(response.status()).toBe(200);
    expect((await response.body()).equals(shown)).toBe(true);
    expect(response.headers()["content-type"]).toContain("image/png");
  }
  await click(page, "피날레");
  await expect(page.getByText("영광의 수상자들")).toBeVisible();
  await page.goto("/?page=my");
  await expect(
    page.locator(".myRoomGroup").first().locator(".roomStatus.finished"),
  ).toBeVisible();
  await page.goto(roomUrl);
  await click(page, "상장 보기");
  await expect(proof).toBeVisible();
  await click(page, "상장 닫기");
  await click(page, "다시 보기");
  await expect(page.getByText("첫 번째 부문")).toBeVisible();
  for (const p of guests) await p.close();
});
