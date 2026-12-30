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
test("reload restores only this tab and logout ends it", async ({ page }) => {
  test.skip(!process.env.SARV_MANAGER_PASSWORD);
  await signIn(page, "manager");
  await expect(page.locator("progress")).toBeVisible();
  const cookie = (await page.context().cookies()).find((c) =>
    c.name.startsWith("sarv-"),
  );
  expect(cookie.httpOnly).toBeTruthy();
  await page.reload();
  await expect(page.locator("progress")).toBeVisible();
  const other = await page.context().newPage();
  await other.goto("/dashboard");
  await expect(other).toHaveURL(/\/login$/);
  await other.close();
  await page.locator("aside>button").click();
  await expect(page).toHaveURL(/login\/manager$/);
  await page.reload();
  await expect(page.locator("input[name=username]")).toBeVisible();
});
test("manager saves staff, inactive room, photo and supplier and reads finance", async ({
  page,
}) => {
  test.skip(!process.env.SARV_MANAGER_PASSWORD);
  test.setTimeout(80000);
  const id = crypto.randomUUID();
  await signIn(page, "manager");
  const tab = async (name) => {
    await page
      .locator("aside")
      .getByRole("button", { name, exact: true })
      .click();
    await expect(
      page.getByRole("heading", { level: 1, name, exact: true }),
    ).toBeVisible();
    await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
  };
  const create = async (data) => {
    await page.locator("#department>details>summary").click();
    const form = page.locator("#department>details form");
    await expect(form).toBeVisible();
    for (const [key, value] of Object.entries(data))
      await form.locator('[name="' + key + '"]').fill(value);
    if (data.title) await form.locator("[name=is_available]").uncheck();
    await form.getByRole("button", { name: "Add", exact: true }).click();
    const row = page.locator("article").filter({ hasText: id });
    await expect(row).toHaveCount(1);
    await row.locator("summary").click();
    return row;
  };
  await tab("Staff directory");
  const staff = await create({
    first_name: "Demo",
    last_name: id,
    email: id + "@example.org",
    phone_number: "09120000000",
    hire_date: "2025-01-01",
  });
  await staff.getByLabel("First name").fill("Updated");
  await staff.getByText("Save", { exact: true }).click();
  await expect(staff.locator("summary")).toContainText("Updated");
  await tab("Room inventory");
  const room = await create({
    title: id,
    title_en: id + " English",
    capacity: "2",
    price_per_night: "500000",
    bed_type: "Twin",
  });
  await expect(room.locator("summary")).toContainText("English");
  await expect(room.locator("summary")).toContainText("Inactive");
  await room.getByLabel("Capacity").fill("3");
  await room.getByText("Save", { exact: true }).click();
  await expect(room.locator("summary")).toContainText("3 guests");
  await room.locator("input[type=file]").setInputFiles("public/sarv.jpg");
  const uploaded = page.waitForResponse(
    (r) =>
      r.url().endsWith("/management/images/") &&
      r.request().method() === "POST",
  );
  await room.getByText("Add photo").click();
  expect((await uploaded).status()).toBe(201);
  await tab("Suppliers");
  for (const [key, value] of Object.entries({
    company: id,
    username: "supplier-" + id,
    email: id + "@example.org",
    password: crypto.randomUUID(),
  }))
    await page.locator('input[name="' + key + '"]').fill(value);
  await page.getByText("Create supplier").click();
  await expect(page.locator("article").filter({ hasText: id })).toHaveCount(1);
  await tab("Finance");
  await expect(page.getByText("Financial activity")).toBeVisible();
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
  await expect(page.getByRole("status")).toBeEmpty();
});

test("weekly occupancy and reception drawer", async ({ page }) => {
  test.skip(!process.env.SARV_MANAGER_PASSWORD);
  await signIn(page, "manager");
  await expect(page.locator(".trend i")).toHaveCount(7);
  await page.getByRole("button", { name: "Front desk", exact: true }).click();
  await page.locator(".ledger article button").first().click();
  await expect(page.locator("dialog.drawer article")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog.drawer")).not.toBeVisible();
});

test("room asset checklist separates template and usable inventory", async ({
  page,
}) => {
  test.skip(!process.env.SARV_MANAGER_PASSWORD);
  await signIn(page, "manager");
  await page.getByRole("button", { name: "Room assets", exact: true }).click();
  await expect(page.getByLabel("Choose room")).toBeVisible();
  await expect(page.getByLabel("Required", { exact: true })).toHaveValue("1");
  await expect(page.getByText("Extra item", { exact: true })).toBeVisible();
  await expect(page.getByRole("status")).toBeEmpty();
});

test("Sarv visual review", async ({ page }) => {
  test.skip(!process.env.SARV_SCREEN_DIR || !process.env.SARV_MANAGER_PASSWORD);
  const shot = async (name) => {
    await page.screenshot({
      path: process.env.SARV_SCREEN_DIR + "/" + name + ".png",
      animations: "disabled",
    });
  };
  await page.setViewportSize({ width: 1440, height: 1010 });
  await page.goto("/");
  await expect(page.locator(".roomCard img").first()).toBeVisible();
  await page
    .locator(".roomCard img")
    .evaluateAll((images) => Promise.all(images.map((img) => img.decode())));
  await shot("home");
  await page.goto("/login/manager");
  await expect(page.getByRole("button", { name: "English" })).toBeVisible();
  await shot("login");
  await page.locator("input[name=username]").fill("sarv-demo-manager");
  await page
    .locator("input[name=password]")
    .fill(process.env.SARV_MANAGER_PASSWORD);
  await page.locator("#account form button").click();
  await expect(page.locator(".trend i")).toHaveCount(7);
  await shot("dashboard");
  await page.getByRole("button", { name: "رزرو و پذیرش" }).click();
  await expect(page.locator(".ledger article").first()).toBeVisible();
  await shot("reception");
  await page.setViewportSize({ width: 390, height: 844 });
  await shot("mobile");
  await page.setViewportSize({ width: 1440, height: 1010 });
  await page.getByRole("button", { name: "امور مالی", exact: true }).click();
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
  await expect(page.locator(".records")).toBeVisible();
  await expect(page.getByRole("status")).toBeEmpty();
  await shot("finance");
  await page
    .getByRole("button", { name: "اموال اتاق‌ها", exact: true })
    .click();
  await expect(page.locator(".stock form").first()).toBeVisible();
  await shot("assets");
  for (const [file, name] of [
    ["rooms", "اتاق‌ها"],
    ["amenities", "امکانات"],
    ["staff", "پرونده کارکنان"],
    ["accounts", "حساب‌ها و نقش‌ها"],
    ["services", "خدمات اقامت"],
    ["tasks", "کارتابل کارها"],
    ["suppliers", "تأمین‌کنندگان"],
    ["orders", "تدارکات"],
  ]) {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp("/dashboard/" + file + "/?$"));
    await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
    await expect(page.getByRole("status")).toBeEmpty();
    if (file === "rooms") {
      await expect(page.locator(".entityRow").first()).toBeVisible();
      const download = page.waitForEvent("download");
      await page.locator(".exportRows").click();
      expect((await download).suggestedFilename()).toMatch(/csv$/);
    }
    await shot(file);
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await shot(file + "-mobile");
    await page.setViewportSize({ width: 1440, height: 1010 });
  }
});

test("template follows room class while inspection belongs to one room", async ({
  page,
}) => {
  test.skip(!process.env.SARV_MANAGER_PASSWORD);
  await signIn(page, "manager");
  await expect(page.locator("progress")).toBeVisible();
  const fixture = {
    rooms: [
      { id: 1, title: "A", room_type: "lux_double" },
      { id: 2, title: "B", room_type: "lux_double" },
      { id: 3, title: "C", room_type: "family_suite" },
    ],
    "class-items": [],
    stock: [],
  };
  for (const [name, rows] of Object.entries(fixture)) {
    await page.route("**/api/v1/management/" + name + "/", (route) => {
      if (route.request().method() === "GET")
        return route.fulfill({ json: rows });
      const data = route.request().postDataJSON();
      const row = {
        ...data,
        id: rows.length + 1,
        inspected_at: "2026-01-01T10:00:00Z",
      };
      rows.push(row);
      return route.fulfill({ status: 201, json: row });
    });
  }
  await page.getByRole("button", { name: "Room assets", exact: true }).click();
  const form = page.locator(".stock form").first();
  await form.getByLabel("Item", { exact: true }).fill("Towel");
  await form.getByLabel("Required").fill("4");
  await form.getByRole("button").click();
  const towel = page.locator(".stock article").filter({ hasText: "Towel" });
  await expect(towel).toContainText("Unchecked");
  await towel.getByLabel("Usable").fill("3");
  await towel.getByLabel("Damaged").fill("1");
  await towel.getByRole("button", { name: "Save inspection" }).click();
  await expect(towel).toContainText("Short 1");
  await page.getByLabel("Choose room").selectOption("2");
  await expect(towel).toContainText("Unchecked");
  await page.getByLabel("Choose room").selectOption("3");
  await expect(towel).toHaveCount(0);
});

test("purchase register filters rows on mobile", async ({ page }) => {
  test.skip(!process.env.SARV_MANAGER_PASSWORD);
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, "manager");
  await page.getByRole("button", { name: "Procurement", exact: true }).click();
  const field = page.getByRole("searchbox", { name: "Search entries" });
  await expect(page.locator(".recordRow").first()).toBeVisible();
  await field.fill("no-item-with-this-name-9949");
  await expect(page.locator(".recordRow")).toHaveCount(0);
  await field.clear();
  await expect(page.locator(".recordRow").first()).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});

test("visible room action, reusable role lifecycle and performance", async ({page})=>{
  test.skip(!process.env.SARV_MANAGER_PASSWORD)
  await signIn(page,"manager")
  await expect(page.locator(".trend i")).toHaveCount(7)
  const open=async label=>{
    await page.getByRole("button",{name:label,exact:true}).click()
    await expect(page.getByRole("heading",{level:1,name:label,exact:true})).toBeVisible()
    await expect(page.getByRole("status")).toBeEmpty()
  }
  await open("Room inventory")
  await page.setViewportSize({width:390,height:844})
  const add=page.locator(".createRecord summary")
  await expect(add).toContainText("Add room")
  await expect(add).toBeInViewport()
  await add.click()
  await expect(page.locator(".createRecord input[name=title]")).toBeVisible()
  await page.keyboard.press("Escape")
  await page.setViewportSize({width:1440,height:1010})
  await open("Access roles")
  const name="شیفت "+Date.now()
  await page.getByLabel("Role name").fill(name)
  await page.getByLabel("rooms Read",{exact:true}).check()
  await page.getByRole("button",{name:"Save role",exact:true}).click()
  await page.getByRole("button",{name:new RegExp(name)}).click()
  await expect(page.getByLabel("rooms Read",{exact:true})).toBeChecked()
  await page.getByLabel("Role name").fill(name+" دوم")
  await page.getByRole("button",{name:"Save role",exact:true}).click()
  await page.getByRole("button",{name:new RegExp(name+" دوم")}).click()
  page.once("dialog",d=>d.accept())
  await page.getByRole("button",{name:"Delete role"}).click()
  await expect(page.getByRole("button",{name:new RegExp(name)})).toHaveCount(0)
  await open("Staff performance")
  await expect(page.locator(".teamCard").first()).toBeVisible()
  await page.setViewportSize({width:390,height:844})
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
})
