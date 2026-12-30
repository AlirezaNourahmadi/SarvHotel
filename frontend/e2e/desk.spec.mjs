import { test, expect } from "@playwright/test";
async function signIn(page, role) {
  await page.goto("/login/" + role);
  await page.getByRole("button", { name: "English" }).click();
  await page.getByLabel("Username").fill("sarv-demo-manager");
  await page
    .getByLabel("Password", { exact: true })
    .fill(process.env.SARV_MANAGER_PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}
test("login routes and direct access", async ({ page }) => {
  await page.goto("/dashboard/accounts");
  await expect(page).toHaveURL(/\/login$/);
  for (const name of [
    "manager",
    "receptionist",
    "guest",
    "staff",
    "supervisor",
    "cleaner",
    "provider",
    "supplier",
  ]) {
    await page.goto("/login/" + name);
    await expect(page.locator("input[name=username]")).toHaveCount(1);
    await expect(page.locator("aside")).toHaveCount(0);
  }
  test.skip(!process.env.SARV_MANAGER_PASSWORD);
  await signIn(page, "guest");
  await expect(page.getByRole("status")).toContainText("Wrong portal");
});
test("mobile manager navigation, report and room search", async ({ page }) => {
  test.skip(!process.env.SARV_MANAGER_PASSWORD);
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, "manager");
  await page.getByLabel("Report period").selectOption("30");
  const download = page.waitForEvent("download");
  await page.getByText("Export report CSV").click();
  expect((await download).suggestedFilename()).toBe("sarv-30.csv");
  for (const [name, path] of Object.entries({
    "Front desk": "reception",
    "Staff directory": "staff",
    Accounts: "accounts",
    Services: "services",
    Amenities: "amenities",
    "Room inventory": "rooms",
  })) {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp("/dashboard/" + path + "$"));
    await expect(page.getByRole("searchbox")).toBeVisible();
    await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
    await expect(page.getByRole("status")).toBeEmpty();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
  }
  await expect(page.locator("article").first()).toBeVisible();
  await page.getByRole("searchbox").fill("zzz-unmatched-9999");
  await expect(page.locator("article")).toHaveCount(0);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/login\/manager$/);
});
test("reload restores only this tab and logout ends it", async ({page})=>{
 test.skip(!process.env.SARV_MANAGER_PASSWORD)
 await signIn(page,"manager")
 await expect(page.locator("progress")).toBeVisible()
 const cookie=(await page.context().cookies()).find(c=>c.name.startsWith("sarv-"))
 expect(cookie.httpOnly).toBeTruthy()
 await page.reload()
 await expect(page.locator("progress")).toBeVisible()
 const other=await page.context().newPage()
 await other.goto("/dashboard")
 await expect(other).toHaveURL(/\/login$/)
 await other.close()
 await page.locator("aside>button").click()
 await expect(page).toHaveURL(/login\/manager$/)
 await page.reload()
 await expect(page.locator("input[name=username]")).toBeVisible()
})
