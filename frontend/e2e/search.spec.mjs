import { test, expect } from "@playwright/test";
test("Persian search combines guests, type, price, amenities and dates", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  const cards = page.locator(".roomCard");
  await expect(cards).toHaveCount(3);
  const pictures = page.locator(".roomCard img");
  await expect
    .poll(() =>
      pictures.evaluateAll(
        (list) =>
          list.filter((img) => img.complete && img.naturalWidth > 600).length,
      ),
    )
    .toBe(3);
  expect(
    new Set(await pictures.evaluateAll((list) => list.map((i) => i.currentSrc)))
      .size,
  ).toBe(3);
  await page.getByLabel("تاریخ ورود").fill("2094-01-03");
  await page.getByLabel("تاریخ خروج").fill("2094-01-06");
  await page.locator(".people > button").click();
  await page.getByLabel("+children").click();
  await page.getByRole("button", { name: "تأیید", exact: true }).click();
  await page.getByRole("button", { name: "جستجوی اتاق" }).click();
  await expect(cards).toHaveCount(2);
  await page.getByRole("button", { name: "فیلترها" }).click();
  await page.getByLabel("جونیور سوئیت").check();
  await page.getByLabel("بالکن").check();
  await page.getByLabel("حداقل").fill("6000000");
  await page.getByLabel("حداکثر").fill("8000000");
  await page.getByRole("button", { name: "اعمال فیلتر" }).click();
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText("سوئیت انار");
  await cards.getByRole("button", { name: "جزئیات و رزرو" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("۲۱٬۶۰۰٬۰۰۰");
  await expect(dialog.locator(".dateField input").first()).toHaveValue(
    "2094-01-03",
  );
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "فیلترها" }).click();
  await page.getByLabel("گاوصندوق").check();
  await page.getByRole("button", { name: "اعمال فیلتر" }).click();
  await expect(cards).toHaveCount(0);
  await page.getByRole("button", { name: "نمایش همه اتاق‌ها" }).click();
  await expect(cards).toHaveCount(3);
  await page.getByLabel("مرتب‌سازی").selectOption("-price");
  await expect(cards.first()).toContainText("نارنج");
  expect(errors).toEqual([]);
});

test("mobile booking resumes after registration and shows refund", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "English" }).click();
  await page.getByLabel("Search arrival").fill("2094-03-01");
  await page.getByLabel("Search departure").fill("2094-03-03");
  await page.getByRole("button", { name: "Check availability" }).click();
  await expect(page.locator(".summary")).toContainText("matching rooms");
  await page
    .getByRole("button", { name: "Select", exact: true })
    .first()
    .click();
  await page.getByRole("button", { name: "Sign in to reserve" }).click();
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByLabel("Username").fill("mobile-" + crypto.randomUUID());
  await page
    .getByLabel("Password", { exact: true })
    .fill(crypto.randomUUID() + "Bc9");
  await page.getByRole("button", { name: "Register", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("8,800,000");
  await dialog.getByRole("button", { name: "Confirm stay" }).click();
  await expect(page.getByRole("status")).toHaveText("Reservation confirmed");
  await page.getByRole("button", { name: "Simulate payment" }).click();
  await expect(page).toHaveURL(/\/payment\/\d+$/);
  await page.getByRole("button", { name: "Confirm simulated payment" }).click();
  await expect(page.getByRole("status")).toHaveText(
    "Simulated payment recorded",
  );
  await page.getByRole("button", { name: "Cancel stay" }).click();
  await expect(page.locator("#account")).toContainText("Refunded");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
test("Persian calendar selects ISO dates and age changes quote", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "تقویم شمسی ورود" }).click();
  await page.locator(".jalali[open]").getByText("بعد", { exact: true }).click();
  await page.locator(".jalali[open] .month button").first().click();
  await expect(page.getByLabel("تاریخ ورود")).toHaveValue(/^\d{4}-\d\d-\d\d$/);
  await page.getByRole("button", { name: "English" }).click();
  await page.getByLabel("Search arrival").fill("2094-01-03");
  await page.getByLabel("Search departure").fill("2094-01-06");
  await page.locator(".people > button").click();
  await page.getByLabel("+children").click();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Check availability" }).click();
  await expect(page.locator(".roomCard")).toHaveCount(2);
  await page
    .getByRole("button", { name: "Select", exact: true })
    .first()
    .click();
  const dialog = page.getByRole("dialog");
  const total = dialog.locator("h3").last();
  await dialog.getByLabel("Child age").selectOption("5");
  const before = await total.innerText();
  await dialog.getByLabel("Child age").selectOption("6");
  await expect(total).not.toHaveText(before);
});

test("calendar icon opens custom Persian and Gregorian views",async({page})=>{
 await page.goto("/")
 const field=page.locator(".dateField").first()
 const box=await field.locator("svg").boundingBox()
 await page.mouse.click(box.x+box.width/2,box.y+box.height/2)
 const dialog=page.locator(".jalali[open]")
 await expect(dialog).toBeVisible()
 await dialog.getByText("میلادی",{exact:true}).click()
 await expect(dialog.getByText("میلادی",{exact:true})).toHaveAttribute("aria-pressed","true")
 await dialog.getByText("بعد",{exact:true}).click()
 await dialog.locator(".month button").first().click()
 await expect(field.locator("input")).toHaveValue(/^\d{4}-\d{2}-01$/)
 await expect(page.locator(".dateField input[type=date]")).toHaveCount(0)
})
