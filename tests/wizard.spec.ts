import { test, expect } from "@playwright/test";
test("wizard recommendations, scrolling and reorder", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?page=create");
  const deadline = page.getByLabel("투표 마감 · 내 기기 시간");
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const name = (await page.getByLabel("시상식 이름").boundingBox())!;
    const date = (await deadline.boundingBox())!;
    expect(date.x).toBeCloseTo(name.x, 0);
    expect(date.width).toBeCloseTo(name.width, 0);
    expect(date.height).toBeGreaterThanOrEqual(50);
    expect(date.x + date.width).toBeLessThan(width);
    await page.screenshot({ path: `/private/tmp/oa-create-date-${width}.jpg` });
  }
  async function expectAddAligned(label: string) {
    const input = (await page
      .getByLabel(label + "1", { exact: true })
      .boundingBox())!;
    const add = (await page
      .getByRole("button", { name: label + " 추가", exact: true })
      .boundingBox())!;
    expect(add.x).toBeCloseTo(input.x, 0);
    expect(add.width).toBeCloseTo(input.width, 0);
    expect(add.height).toBeCloseTo(input.height, 0);
  }
  await page.getByRole("button", { name: "다음", exact: true }).click();
  await expectAddAligned("참가자");
  await page.screenshot({ path: "/private/tmp/oa-create-participants.jpg" });
  for (let i = 1; i <= 3; i++)
    await page.getByLabel("참가자" + i, { exact: true }).fill("참가" + i);
  for (let i = 4; i <= 12; i++)
    await page.getByRole("button", { name: "참가자 추가" }).click();
  expect(
    await page
      .locator(".wizardRow b")
      .last()
      .evaluate((el) => el.getBoundingClientRect().height),
  ).toBeLessThan(25);
  for (let i = 4; i <= 12; i++)
    await page.getByLabel("참가자" + i, { exact: true }).fill("참가" + i);
  await page.getByRole("button", { name: "다음", exact: true }).click();
  await expectAddAligned("시상 부문");
  await page.screenshot({ path: "/private/tmp/oa-create-awards.jpg" });
  const scroll = page.locator(".suggestionScroll");
  await expect(scroll.locator("button")).toHaveCount(15);
  expect(
    await scroll.evaluate((el) => el.scrollHeight > el.clientHeight),
  ).toBeTruthy();
  await page.getByRole("button", { name: "올해의 지각왕" }).click();
  await expect(page.getByLabel("시상 부문4", { exact: true })).toHaveValue(
    "올해의 지각왕",
  );
  await page.getByRole("button", { name: "4번 위로" }).click();
  await expect(page.getByLabel("시상 부문3", { exact: true })).toHaveValue(
    "올해의 지각왕",
  );
  const grip = page.getByRole("button", { name: "3번 시상 부문 순서 변경" });
  await grip.scrollIntoViewIfNeeded();
  const from = (await grip.boundingBox())!;
  const target = (await page.locator("[data-award-row='0']").boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    target.x + target.width / 2,
    target.y + target.height / 2,
    { steps: 12 },
  );
  await page.mouse.up();
  await expect(page.getByLabel("시상 부문1", { exact: true })).toHaveValue(
    "올해의 지각왕",
  );
});
