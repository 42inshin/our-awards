import { test, expect } from "@playwright/test";
test("one portrait at a time and delayed reveal", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    const play = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer)
        document.body.setAttribute(
          "data-play",
          this.buffer.duration.toFixed(1),
        );
      return play.apply(this, args);
    };
  });
  await page.goto("/?page=preview");
  await expect(page.locator(".particle-ambient i")).toHaveCount(14);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("소리 켜기").click();
  await button("첫 번째 부문").click();
  await expect(page.locator(".particle-ceremony i")).toHaveCount(22);
  await button("후보 소개").click();
  for (const [i, name] of ["지우", "도윤", "하린"].entries()) {
    await expect(page.locator("h3")).toHaveText(name);
    await expect(page.locator(".feature .portrait")).toHaveCount(1);
    if (i === 1) await page.setViewportSize({ width: 390, height: 844 });
    await expect(button(i < 2 ? "다음 후보" : "발표 준비")).toBeEnabled();
    await page.screenshot({ path: "/private/tmp/focus" + i + ".jpg" });
    if (i < 2) await button("다음 후보").click();
  }
  await button("발표 준비").click();
  await expect(page.locator(".particle-reveal i")).toHaveCount(34);
  await expect(button("수상자 공개")).toBeDisabled();
  await expect(page.locator("body")).toHaveAttribute("data-play", /^4\./);
  await expect(page.locator(".lineup .portrait")).toHaveCount(3);
  await expect(button("수상자 공개")).toBeEnabled({ timeout: 6000 });
  await button("수상자 공개").click();
  await expect(page.getByText("WINNER")).toBeVisible();
  await expect(page.locator(".laureates .portrait")).toHaveCount(1);
  await expect(page.locator(".winnerBurst span")).toHaveCount(44);
  await page.waitForTimeout(350);
  await page.screenshot({ path: "/private/tmp/oa-winner-burst.jpg" });
  await expect(page.locator("body")).toHaveAttribute("data-play", /^7\./);
});
