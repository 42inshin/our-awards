import { test, expect, type Locator } from "@playwright/test";

async function expectPaperlogy(locator: Locator, weight: string) {
  await expect(locator).toBeVisible();
  const font = await locator.evaluate(async (element) => {
    const style = getComputedStyle(element);
    await document.fonts.ready;
    const loaded = await document.fonts.load(
      style.fontWeight + ' 32px "Paperlogy"',
      element.textContent || "OUR AWARDS",
    );
    return {
      family: style.fontFamily,
      weight: style.fontWeight,
      fontLoaded: loaded.some(
        (face) => face.status === "loaded" && face.family === "Paperlogy",
      ),
      fits: element.scrollWidth <= element.clientWidth + 2,
    };
  });
  expect(font.family).toContain("Paperlogy");
  expect(font.weight).toBe(weight);
  expect(font.fontLoaded).toBe(true);
  expect(font.fits).toBe(true);
}

for (const viewport of [
  { width: 1440, height: 810 },
  { width: 390, height: 844 },
]) {
  test(
    "Paperlogy title and ceremony at " + viewport.width + "px",
    async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto("/");
      await expectPaperlogy(page.locator(".brand"), "800");
      await expectPaperlogy(page.locator(".hero h1"), "800");
      await page.screenshot({
        path: "/private/tmp/oa-font-home-" + viewport.width + ".jpg",
      });
      await page.getByRole("link", { name: "시상식 미리보기" }).click();
      const click = (name: string) =>
        page.getByRole("button", { name, exact: true }).click();
      await click("첫 번째 부문");
      await expectPaperlogy(page.locator(".stage h2").first(), "700");
      await click("후보 소개");
      await expectPaperlogy(page.locator(".caption h3"), "700");
      await page.screenshot({
        path: "/private/tmp/oa-font-nominee-" + viewport.width + ".jpg",
      });
      await click("다음 후보");
      await click("다음 후보");
      await click("발표 준비");
      await click("수상자 공개");
      await expectPaperlogy(page.locator(".stage h2").last(), "700");
      await page.screenshot({
        path: "/private/tmp/oa-font-winner-" + viewport.width + ".jpg",
      });
    },
  );
}
