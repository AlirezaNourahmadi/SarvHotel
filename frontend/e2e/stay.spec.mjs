import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("guest registers, books, simulates payment and cancels", async ({
  page,
}) => {
  await page.goto("/login/guest");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.getByRole("button", { name: "English" }).click();
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByLabel("Username").fill("demo-" + randomUUID());
  await page.getByLabel("Password").fill(randomUUID() + "aA1");
  await page.getByRole("button", { name: "Register", exact: true }).click();
  await expect(page.getByRole("heading", { name: "My stays" })).toBeVisible();
  await page
    .getByRole("button", { name: "Select", exact: true })
    .first()
    .click();
  await page.getByLabel("Arrival", { exact: true }).fill("2091-02-01");
  await page.getByLabel("Departure", { exact: true }).fill("2091-02-03");
  await page.getByRole("button", { name: "Confirm stay" }).click();
  await expect(page.getByRole("status")).toHaveText("Reservation confirmed");
  await page.getByRole("button", { name: "Simulate payment" }).click();
  await expect(page).toHaveURL(/\/payment\/\d+$/);
  await page.getByRole("button", { name: "Confirm simulated payment" }).click();
  await expect(page.getByRole("status")).toHaveText(
    "Simulated payment recorded",
  );
  await page.getByRole("button", { name: "Cancel stay" }).click();
  await expect(page.getByRole("status")).toHaveText("Reservation cancelled");
});

test("manager issues a purchase order and supplier reports delivery", async ({
  browser,
}) => {
  test.skip(
    !process.env.SARV_MANAGER_PASSWORD || !process.env.SARV_SUPPLIER_PASSWORD,
    "Requires seeded demo accounts",
  );
  const manager = await browser.newPage(),
    seller = await browser.newPage();
  const item = "Linen " + randomUUID();
  async function login(page, role, password) {
    await page.goto(
      (process.env.HOTEL_WEB_URL || "http://127.0.0.1:13000") +
        "/login/" +
        role,
    );
    await page.getByRole("button", { name: "English" }).click();
    await page.getByLabel("Username").fill("sarv-demo-" + role);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
  }
  await login(manager, "manager", process.env.SARV_MANAGER_PASSWORD);
  await manager.getByLabel("Report period").selectOption("7");
  await manager.getByRole("button", { name: "Procurement" }).click();
  const form = manager
    .locator("form")
    .filter({ has: manager.getByRole("button", { name: "Issue order" }) });
  await form.getByLabel("Description").fill(item);
  await form.getByLabel("Amount (toman)").fill("125000");
  await form.getByRole("button").click();
  await expect(manager.locator(".recordRow").filter({hasText:item}).locator(".pill")).toContainText(
    "issued",
  );
  await login(seller, "supplier", process.env.SARV_SUPPLIER_PASSWORD);
  const row = seller.locator("article").filter({ hasText: item });
  await row.getByRole("button").click();
  await expect(row).toContainText("accepted");
  await row.getByRole("button").click();
  await expect(row).toContainText("delivered");
  await manager.getByRole("button", { name: "Overview" }).click();
  await expect(manager.locator("progress")).toBeVisible();
  await manager.getByRole("button", { name: "Procurement" }).click();
  const received = manager.locator("article").filter({ hasText: item });
  await received.getByRole("button").click();
  await expect(received).toContainText("received");
  await manager.close();
  await seller.close();
});

test("Persian mobile layout fits viewport and switches to English", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "آرامش در دل حیاط", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.getByRole("button", { name: "English" }).click();
  await expect(
    page.getByRole("heading", { name: "Courtyard calm", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});

test("staff resubmission requires independent review", async ({ browser }) => {
  test.skip(
    !process.env.SARV_SUPERVISOR_PASSWORD || !process.env.SARV_CLEANER_PASSWORD,
    "Demo team required",
  );
  async function login(role, password) {
    const page = await browser.newPage();
    await page.goto(
      (process.env.HOTEL_WEB_URL || "http://127.0.0.1:13000") +
        "/login/" +
        role,
    );
    await page.getByRole("button", { name: "English" }).click();
    await page.getByLabel("Username").fill("sarv-demo-" + role);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Tasks", exact: true }),
    ).toBeVisible();
    return page;
  }
  const task = "Check linen " + randomUUID();
  const supervisor = await login(
    "supervisor",
    process.env.SARV_SUPERVISOR_PASSWORD,
  );
  await supervisor.getByLabel("Title", { exact: true }).fill(task);
  await supervisor
    .getByLabel("Description", { exact: true })
    .fill("Inspect all bedding.");
  await supervisor
    .getByRole("combobox", { name: "Assignee", exact: true })
    .selectOption({ label: "sarv-demo-cleaner" });
  await supervisor.getByLabel("Due", { exact: true }).fill("2090-05-01T10:00");
  await supervisor.getByRole("button", { name: "Assign", exact: true }).click();
  await expect(supervisor.getByText(task, { exact: true })).toBeVisible();
  await supervisor.close();
  for (const stage of ["submit", "return", "submit", "approve"]) {
    const worker = stage === "submit";
    const page = worker
      ? await login("cleaner", process.env.SARV_CLEANER_PASSWORD)
      : await login("supervisor", process.env.SARV_SUPERVISOR_PASSWORD);
    const row = page.locator("article").filter({ hasText: task });
    await row
      .getByRole("combobox", { name: "Action", exact: true })
      .selectOption(stage);
    await row
      .getByLabel("Evidence or reason")
      .fill(stage === "return" ? "Replace linen" : "Checked bedding");
    await row.getByRole("button", { name: "Save", exact: true }).click();
    await expect(row).toContainText(
      {
        submit: "Awaiting review",
        return: "Correction requested",
        approve: "Approved",
      }[stage],
    );
    if (worker)
      await expect(
        row.getByRole("combobox", { name: "Action", exact: true }),
      ).toHaveCount(0);
    await page.close();
  }
});

test("guest updates private profile and reads service history", async ({
  page,
}) => {
  await page.goto("/register");
  await page.getByRole("button", { name: "English" }).click();
  await page.getByLabel("Username").fill("profile-" + randomUUID());
  await page.getByLabel("Password").fill(randomUUID() + "bA2");
  await page.getByRole("button", { name: "Register", exact: true }).click();
  await page.getByRole("button", { name: "Open guest panel" }).click();
  await page.getByRole("button", { name: "Profile", exact: true }).click();
  await page.getByLabel("First name").fill("Maryam");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Requests" }).click();
  await expect(
    page.getByText("Open your stay to request a service"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Profile", exact: true }).click();
  await expect(page.getByLabel("First name")).toHaveValue("Maryam");
});
