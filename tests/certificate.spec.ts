import { test, expect } from "@playwright/test";
test("automatic certificate preview, zoom, and co-winners", async ({
  page,
}) => {
  await page.goto("/?page=preview");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("첫 번째 부문");
  for (const title of ["하린", "민재"]) {
    for (const button of [
      "후보 소개",
      "다음 후보",
      "다음 후보",
      "발표 준비",
      "수상자 공개",
      "상장 수여",
    ])
      await click(button);
    const proof = page.locator(".proof img");
    await expect(proof).toHaveAttribute("alt", new RegExp(title));
    await expect
      .poll(() =>
        proof.evaluate((img) => (img as HTMLImageElement).naturalHeight),
      )
      .toBe(3508);
    await page.screenshot({ path: "/private/tmp/cert-" + title + ".jpg" });
    await proof.click();
    const centered = await page.locator(".enlarged img").evaluate(img => {
      const rect = img.getBoundingClientRect();
      return Math.abs(rect.x + rect.width / 2 - innerWidth / 2) < 3 && Math.abs(rect.y + rect.height / 2 - innerHeight / 2) < 3;
    });
    expect(centered).toBe(true);
    await page.screenshot({ path: "/private/tmp/cert-zoom.jpg" });
    await click("확대 닫기");
    if (title === "하린") {
      await page.setViewportSize({ width: 390, height: 844 });
      await click("다음 부문");
    } else {
      const original = await proof.getAttribute("src");
      await click("유나");
      await expect(proof).toHaveAttribute("alt", /유나/);
      await expect(proof).not.toHaveAttribute("src", original!);
    }
  }
});
