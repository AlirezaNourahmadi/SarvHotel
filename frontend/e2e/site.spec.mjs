import { test, expect } from "@playwright/test";

// Browser-only design review. No admin credentials or writes to the running hotel.
test("editor preview and publication payload with isolated session", async ({
  page,
}) => {
  await page.route("**/session", (route) =>
    route.fulfill({ json: { access: "test" } }),
  );
  await page.route("**/api/v1/me/", (route) =>
    route.fulfill({
      json: {
        id: 123,
        username: "editor",
        is_site_admin: true,
        is_staff: true,
      },
    }),
  );
  let published,draft
  await page.route("**/api/v1/site/draft/",route=>{
    if(route.request().method()==="PUT")draft=route.request().postDataJSON()
    return route.fulfill(draft?{json:draft}:{status:204})
  })
  await page.route("**/api/v1/site/versions/",route=>route.fulfill({json:published?[{id:1,published_at:new Date().toISOString(),content:published}]:[]}))

  await page.route("**/api/v1/site/publish/", (route) => {
    published = route.request().postDataJSON();
    return route.fulfill({ json: published });
  });
  await page.goto("/login/site");
  await page.getByRole("button", { name: "English" }).click();
  await page.getByLabel("Username").fill("editor");
  await page.getByLabel("Password", { exact: true }).fill("test-only");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/dashboard\/site$/);
  if (process.env.SARV_SCREEN_DIR) {
    await expect(page.locator(".studio .sample")).toBeVisible();
    await page.getByRole("button", { name: "فارسی" }).click();
    await expect(page.locator(".sample h2")).toContainText("آرامش در دل حیاط");
    await page.screenshot({
      path: process.env.SARV_SCREEN_DIR + "/editor.png",
      animations: "disabled",
    });
    await page.getByRole("button", { name: "English" }).click();
  }
  await page.getByRole("searchbox").fill("Courtyard calm");
  await page
    .getByPlaceholder("Courtyard calm", { exact: true })
    .fill("A weekend in Yazd");
  await expect(page.locator(".sample h2")).toHaveText("A weekend in Yazd");
  await page.getByText("Add section or page").click()
  await page.locator(".studio article details summary").first().click()
  await page.getByRole("combobox",{name:"Placement"}).selectOption("page")
  await page.getByRole("button",{name:"Save draft"}).click()
  await expect(page.getByText("Load draft")).toBeVisible()
  expect(draft.blocks[0].placement).toBe("page")
  await page.getByRole("button", { name: "Publish changes" }).click();
  await expect(page.getByText("Published", { exact: true })).toBeVisible();
  expect(published.labels["en:Courtyard calm"]).toBe("A weekend in Yazd");
});

test("guest sees published hero and hidden story with test theme", async ({
  page,
}) => {
  await page.route("**/api/v1/site/", async (route) => {
    const settings = await (await route.fetch()).json();
    await route.fulfill({
      json: {
        ...settings,
        show_about: false,
        labels: { "fa:آرامش در دل حیاط": "روزهای یزد" },
      },
    });
  });
  await page.goto("/");
  await expect(page.locator(".intro h1")).toHaveText("روزهای یزد");
  await expect(page.locator("#house")).toHaveCount(0);
});
