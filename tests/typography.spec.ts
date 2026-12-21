import { test, expect, type Locator } from "@playwright/test";

async function expectFont(locator: Locator, family: string, weight: string) {
  await expect(locator).toBeVisible();
  const font = await locator.evaluate(async (element, family) => {
    const style = getComputedStyle(element);
    await document.fonts.ready;
    const loaded = await document.fonts.load(
      style.fontWeight + ' 32px "' + family + '"',
      element.textContent || "OUR AWARDS",
    );
    return {
      family: style.fontFamily,
      weight: style.fontWeight,
      fontLoaded: loaded.some(
        (face) => face.status === "loaded" && face.family === family,
      ),
      fits: element.scrollWidth <= element.clientWidth + 2,
    };
  }, family);
  expect(font.family).toContain(family);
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
      await expectFont(page.locator(".brand"), "Cinzel", "600");
      await expectFont(page.locator(".hero h1"), "Cinzel", "600");
      const title = await page.locator(".titleBlock").boundingBox();
      const hero = await page.locator(".hero").boundingBox();
      const footer = await page.locator(".hero > small").boundingBox();
      expect(title!.y - hero!.y).toBeGreaterThan(hero!.height * 0.5);
      expect(title!.y + title!.height).toBeLessThan(footer!.y);
      expect(footer!.y).toBeGreaterThan(hero!.height * 0.85);
      await page.screenshot({
        path: "/private/tmp/oa-font-home-" + viewport.width + ".jpg",
      });
      await page.getByRole("button", { name: "이용 방법" }).click();
      await expectFont(
        page.getByRole("dialog").getByRole("heading", { name: "이용 방법" }),
        "Paperlogy",
        "700",
      );
      await page.getByRole("button", { name: "닫기" }).click();
      await page.getByRole("link", { name: "시상식 만들기" }).click();
      await expectFont(
        page.getByRole("heading", { name: "시상식 만들기" }),
        "Paperlogy",
        "700",
      );
      await page.goto("/?page=preview");
      const click = (name: string) =>
        page.getByRole("button", { name, exact: true }).click();
      await click("첫 번째 부문");
      await expectFont(page.locator(".stage h2").first(), "Paperlogy", "700");
      await click("후보 소개");
      await expectFont(page.locator(".caption h3"), "Paperlogy", "700");
      await page.screenshot({
        path: "/private/tmp/oa-font-nominee-" + viewport.width + ".jpg",
      });
      await click("다음 후보");
      await expect(page.locator(".feature .caption h3")).toHaveText("도윤");
      await expectFont(
        page.locator(".feature .caption h3"),
        "Paperlogy",
        "700",
      );
      await expect(page.locator(".feature .portrait")).toHaveCount(1);
      await page.screenshot({
        path: "/private/tmp/oa-font-second-nominee-" + viewport.width + ".jpg",
      });
      await click("다음 후보");
      await click("발표 준비");
      await click("수상자 공개");
      await expect(page.locator(".laureates .portrait")).toHaveCount(1);
      await expect(page.locator(".winnerBurst")).toHaveCount(0);
      await expectFont(page.locator(".stage h2").last(), "Paperlogy", "700");
      await page.screenshot({
        path: "/private/tmp/oa-font-winner-" + viewport.width + ".jpg",
      });
    },
  );
}
