import { test, expect } from "@playwright/test";

test("multiple rooms survive closing browser tabs, with separate host and invite entries", async ({
  page,
  browser,
}) => {
  async function create(title: string) {
    await page.goto("/?page=create");
    await page.getByLabel("시상식 이름").fill(title);
    await page.getByRole("button", { name: "다음", exact: true }).click();
    for (let i = 1; i <= 3; i++)
      await page.getByLabel("참가자" + i, { exact: true }).fill("멤버" + i);
    await page.getByRole("button", { name: "다음", exact: true }).click();
    await page.getByRole("button", { name: "시상식 열기" }).click();
    await expect(page.locator("details")).toHaveCount(2);
    return page.url();
  }
  const first = await create("첫 번째 QA 시상식");
  const second = await create("두 번째 QA 시상식");
  const code = (await page.locator("details small").first().textContent())!;
  const guest = await page.context().newPage();
  await guest.goto(second + "#" + code);
  await guest.getByRole("button", { name: "입장하기" }).click();
  await expect(
    guest.locator("b").filter({ hasText: /멤버2 님/ }),
  ).toBeVisible();
  await guest.close();
  const context = page.context();
  const storageState = await context.storageState();
  const reopened = await browser.newContext({ storageState });
  const next = await reopened.newPage();
  await page.close();
  await next.goto(new URL("/?page=my", first).href);
  const hostGroup = next.locator(".myRoomGroup").first();
  const guestGroup = next.locator(".myRoomGroup").last();
  await expect(hostGroup.locator(".myRoomCard")).toHaveCount(2);
  await expect(guestGroup.locator(".myRoomCard")).toHaveCount(1);
  await guestGroup.getByRole("button", { name: /두 번째 QA 시상식/ }).click();
  await expect(next.locator("b").filter({ hasText: /멤버2 님/ })).toBeVisible();
  await next.goto(new URL("/?page=my", first).href);
  await next.getByRole("button", { name: /첫 번째 QA 시상식/ }).click();
  await expect(next).toHaveURL(first);
  await expect(next.locator("b").filter({ hasText: /멤버1 님/ })).toBeVisible();
  await reopened.close();
});
