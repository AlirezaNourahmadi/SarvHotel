"use client";
import { useState, useEffect } from "react";
export const can = (p, key) => p.is_manager || p.grants?.includes(key);
const names = {
  rooms: "اتاق‌ها",
  amenities: "امکانات",
  images: "تصاویر اتاق",
  staff: "پرونده کارکنان",
  "class-items": "الگوی اموال",
  stock: "موجودی اتاق",
  contracts: "قراردادها",
  payments: "پرداخت حقوق",
  performance: "گزارش عملکرد",
  tasks: "وظایف و بازبینی",
  reception: "پذیرش و ورود و خروج",
  services: "خدمات و واگذاری",
  orders: "سفارش و دریافت",
  finance: "گزارش گردش مالی",
  charges: "هزینه و ابطال",
  accounts: "حساب‌های کاربران",
  suppliers: "تأمین‌کنندگان",
};
export function Roles({ api, t, run, busy }) {
  const [roles, list] = useState([]),
    [catalog, set] = useState({}),
    [role, edit] = useState({}),
    [users, accounts] = useState([]),
    [user, pick] = useState(""),
    [note, say] = useState("");
  async function load() {
    const [a, b, c] = await Promise.all(
      ["roles", "roles/catalog", "accounts"].map((k) =>
        api("management/" + k + "/"),
      ),
    );
    list(a);
    set(b);
    accounts(c.filter((u) => u.is_staff && !u.is_manager));
  }
  useEffect(() => {
    run(load);
  }, []);
  function save(e) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    run(async () => {
      say("");
      await api(
        "management/roles/" + (role.id ? role.id + "/" : ""),
        { name: d.get("name").trim(), grants: d.getAll("grant") },
        undefined,
        role.id ? "PATCH" : "POST",
      );
      edit({});
      await load();
      say(t("نقش ذخیره شد", "Role saved"));
    });
  }
  return (
    <section className="teamPanel">
      <div className="roleList">
        <button
          className="addAction"
          onClick={() => {
            edit({});
            requestAnimationFrame(() => {
              const form = document.querySelector(".teamPanel form");
              form.reset();
              form.elements.name.focus();
            });
          }}
        >
          {t("افزودن نقش", "New role")}
        </button>
        {roles.map((r) => (
          <button
            key={r.id}
            aria-pressed={role.id === r.id}
            onClick={() => edit(r)}
          >
            {r.name} · {r.members.length}
          </button>
        ))}
      </div>
      <strong aria-live="polite">{note}</strong>
      <form
        className="teamCard"
        key={role.id || roles.length + "new"}
        onSubmit={save}
      >
        <label>
          {t("نام نقش", "Role name")}
          <input
            name="name"
            required
            maxLength={100}
            defaultValue={role.name}
          />
        </label>
        <p>
          {t(
            "هر سطر یک بخش است. برای دسترسی از پنل، مشاهدهٔ بخش را هم انتخاب کنید. مجوزهای نقش‌های یک کارمند با هم جمع می‌شوند.",
            "Enable read for panel access. Permissions from all assigned roles are combined.",
          )}
        </p>
        <div className="matrix">
          <b>{t("بخش", "Module")}</b>
          {["ایجاد", "مشاهده", "ویرایش", "حذف"].map((x, i) => (
            <b key={x}>{t(x, ["Create", "Read", "Edit", "Delete"][i])}</b>
          ))}
        </div>
        {Object.entries(catalog).map(([k, ops]) => (
          <div className="matrix" key={k}>
            <span>{t(names[k], k)}</span>
            {Array.from("crud").map((op, i) => (
              <label key={op}>
                {ops.includes(op) ? (
                  <input
                    type="checkbox"
                    name="grant"
                    value={k + "." + op}
                    aria-label={
                      t(names[k], k) +
                      " " +
                      t(
                        ["ایجاد", "مشاهده", "ویرایش", "حذف"][i],
                        ["Create", "Read", "Edit", "Delete"][i],
                      )
                    }
                    defaultChecked={role.grants?.includes(k + "." + op)}
                  />
                ) : (
                  "—"
                )}
              </label>
            ))}
          </div>
        ))}
        <p>
          {t(
            "حقوق و قراردادها به مشاهدهٔ عملکرد، ثبت سفارش به مشاهدهٔ تأمین‌کنندگان و ثبت هزینه به مشاهدهٔ پذیرش نیاز دارد. ویرایش در پذیرش برای ورود و خروج، در هزینه برای ابطال، در سفارش برای تحویل و در کارتابل برای بازبینی کار ارجاع‌شده است. اموال به مشاهدهٔ اتاق، الگو و موجودی نیاز دارد. نقش‌ها و حساب‌های مدیریتی فقط در اختیار مدیر هستند.",
            "Inventory requires room, class-item and stock read access. Only managers control roles.",
          )}
        </p>
        <button disabled={busy}>{t("ذخیره نقش", "Save role")}</button>
        {role.id && (
          <button
            type="button"
            className="danger"
            disabled={busy || !!role.members.length}
            onClick={() =>
              confirm(t("نقش حذف شود؟", "Delete role?")) &&
              run(async () => {
                await api(
                  "management/roles/" + role.id + "/",
                  null,
                  undefined,
                  "DELETE",
                );
                edit({});
                await load();
                say(t("حذف شد", "Deleted"));
              })
            }
          >
            {role.members.length
              ? t("ابتدا تخصیص‌ها را بردارید", "Remove assignments first")
              : t("حذف نقش", "Delete role")}
          </button>
        )}
      </form>
      <form
        className="teamCard"
        onSubmit={(e) => {
          e.preventDefault();
          const d = new FormData(e.currentTarget);
          run(async () => {
            say("");
            await api("management/roles/assign/", {
              account: user,
              roles: d.getAll("role"),
            });
            await load();
            say(t("تخصیص ذخیره شد", "Assignment saved"));
          });
        }}
      >
        <h2>{t("تخصیص نقش به کارمند", "Assign roles")}</h2>
        <select
          required
          aria-label={t("حساب کارمند", "Employee login")}
          value={user}
          onChange={(e) => pick(e.target.value)}
        >
          <option value="">{t("انتخاب کارمند", "Select employee")}</option>
          {users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.first_name} {u.last_name} · {u.username}
            </option>
          ))}
        </select>
        <div key={user + JSON.stringify(roles)} className="roleList">
          {roles.map((r) => (
            <label key={r.id}>
              <input
                type="checkbox"
                name="role"
                value={r.id}
                defaultChecked={r.members.includes(Number(user))}
              />
              {r.name}
            </label>
          ))}
        </div>
        <button disabled={busy || !user}>
          {t("ذخیره تخصیص", "Save assignment")}
        </button>
        <p>{note}</p>
      </form>
    </section>
  );
}
export function Performance({ api, profile: p, t, en, run, busy }) {
  const [report, set] = useState(null),
    [contracts, store] = useState([]),
    [payments, paid] = useState([]),
    [search, query] = useState("");
  async function load() {
    const [a, b, c] = await Promise.all(
      ["performance", "contracts", "payments"].map((k) =>
        can(p, k + ".r") ? api("management/" + k + "/") : [],
      ),
    );
    set(a);
    store(b);
    paid(c);
  }
  useEffect(() => {
    run(load);
  }, []);
  const money = (n) =>
    Number(n).toLocaleString(en ? "en" : "fa") + " " + t("تومان", "toman");
  function submit(kind, id, row) {
    return (e) => {
      e.preventDefault();
      const form = e.currentTarget,
        body = { ...Object.fromEntries(new FormData(form)), employee: id };
      run(async () => {
        await api(
          "management/" + kind + "/" + (row ? row.id + "/" : ""),
          body,
          undefined,
          row ? "PATCH" : "POST",
        );
        if (!row) form.reset();
        await load();
      });
    };
  }
  function contract(id, row) {
    return (
      <form
        key={JSON.stringify(row)}
        className="teamFields"
        onSubmit={submit("contracts", id, row)}
      >
        <label>
          {t("شروع قرارداد", "Starts")}
          <input required type="date" name="start" defaultValue={row?.start} />
        </label>
        <label>
          {t("پایان قرارداد", "Ends")}
          <input required type="date" name="end" defaultValue={row?.end} />
        </label>
        <label>
          {t("حقوق ماهانه (تومان)", "Salary (toman)")}
          <input
            required
            type="number"
            min="1"
            name="monthly_salary"
            defaultValue={row?.monthly_salary}
          />
        </label>
        <button className={row ? "" : "addAction"} disabled={busy}>
          {row
            ? t("اصلاح قرارداد", "Update")
            : t("ثبت قرارداد", "Add contract")}
        </button>
      </form>
    );
  }
  if (!report) return null;
  return (
    <section className="teamPanel">
      <p>
        {t(
          "مقایسه بر اساس تعداد کارهای تأییدشده از شروع ماه میلادی تا امروز و کل ماه قبل است. روزهای دو بازه یکسان نیستند.",
          "Approved jobs this calendar month to date versus the full previous month.",
        )}{" "}
        <bdi>
          {report.previous} · {report.start} — {report.today}
        </bdi>
      </p>
      <input
        type="search"
        placeholder={t("جست‌وجوی کارمند", "Find employee")}
        value={search}
        onChange={(e) => query(e.target.value)}
      />
      {!report.rows.length && (
        <p>{t("ابتدا پرونده کارمند بسازید", "Create an employee first")}</p>
      )}
      {report.rows
        .filter((r) => r.name.toLowerCase().includes(search.toLowerCase()))
        .map((r) => {
          const id = r.employee,
            all = contracts.filter((x) => x.employee === id),
            active = all.find(
              (x) => x.start <= report.today && x.end >= report.today,
            ),
            receipts = payments.filter((x) => x.employee === id),
            sum = (rows) => money(rows.reduce((a, x) => a + x.amount, 0)),
            delta = r.current - r.previous;
          return (
            <article className="teamCard" key={id || "user" + r.login}>
              <h2>
                {r.name} <small>#{id || r.login}</small>
              </h2>
              {!id && (
                <p>
                  {t(
                    "برای ثبت قرارداد و پرداخت، این حساب را در پرونده کارکنان متصل کنید.",
                    "Link this login in Staff directory before recording pay or contracts.",
                  )}
                </p>
              )}
              {!r.linked ? (
                <p>{t("حساب کاربری متصل نیست", "No linked login")}</p>
              ) : (
                <>
                  <div className="teamStats">
                    {[
                      [t("تأیید این ماه", "Approved MTD"), r.current],
                      [t("ماه قبل", "Previous month"), r.previous],
                      [
                        t("تغییر تعداد", "Change"),
                        (delta > 0 ? "+" : "") +
                          delta +
                          (r.previous
                            ? " (" +
                              Math.round((delta * 100) / r.previous) +
                              "%)"
                            : ""),
                      ],
                      [t("بازگشت در دو ماه", "Returns"), r.returns.length],
                    ].map(([k, v]) => (
                      <div key={k}>
                        {k}
                        <b dir="ltr">{v}</b>
                      </div>
                    ))}
                  </div>
                  <details>
                    <summary>
                      {t("تحویل ناقص و کارهای باز", "Returned & open work")} ·{" "}
                      {r.pending.length}
                    </summary>
                    {r.returns.map((x, i) => (
                      <p key={i}>
                        {x.date} · {x.title} · {x.note}
                      </p>
                    ))}
                    {r.pending.map((x) => (
                      <p key={x.id}>
                        {x.title} ·{" "}
                        {t(
                          {
                            assigned: "در دست انجام",
                            submitted: "منتظر بررسی",
                            returned: "نیازمند اصلاح",
                          }[x.state],
                          x.state,
                        )}{" "}
                        {x.late && t(" · گذشته از موعد", " · overdue")}
                      </p>
                    ))}
                  </details>
                </>
              )}
              {!!id && can(p, "contracts.r") && (
                <details>
                  <summary>
                    {active
                      ? t("حقوق ماهانه", "Monthly salary") +
                        " · " +
                        money(active.monthly_salary) +
                        " · " +
                        t("تا ", "until ") +
                        active.end +
                        " · " +
                        Math.round(
                          (Date.parse(active.end) - Date.parse(report.today)) /
                            86400000,
                        ) +
                        t(" روز باقی‌مانده", " days left")
                      : t("بدون قرارداد فعال", "No active contract")}
                  </summary>
                  {all.map((x) => (
                    <div key={x.id}>
                      <p>
                        {x.start} — {x.end} · {money(x.monthly_salary)}
                      </p>
                      {can(p, "contracts.u") && contract(id, x)}
                      {can(p, "contracts.d") && (
                        <button
                          className="danger"
                          onClick={() =>
                            confirm(
                              t("قرارداد حذف شود؟", "Delete contract?"),
                            ) &&
                            run(async () => {
                              await api(
                                "management/contracts/" + x.id + "/",
                                null,
                                undefined,
                                "DELETE",
                              );
                              await load();
                            })
                          }
                        >
                          {t("حذف قرارداد", "Delete contract")}
                        </button>
                      )}
                    </div>
                  ))}
                  {can(p, "contracts.c") && contract(id)}
                </details>
              )}
              {!!id && can(p, "payments.r") && (
                <details>
                  <summary>
                    {t("پرداخت این ماه", "Paid MTD")} ·{" "}
                    {sum(receipts.filter((x) => x.paid_on >= report.start))} |{" "}
                    {t("مجموع", "Total")} · {sum(receipts)}
                  </summary>
                  {receipts.map((x) => (
                    <p key={x.id}>
                      {x.paid_on} · {money(x.amount)} · {x.reference}
                    </p>
                  ))}
                  {can(p, "payments.c") && (
                    <form
                      className="teamFields"
                      onSubmit={submit("payments", id)}
                    >
                      <label>
                        {t("تاریخ پرداخت", "Paid on")}
                        <input
                          type="date"
                          name="paid_on"
                          required
                          max={report.today}
                        />
                      </label>
                      <label>
                        {t("مبلغ (تومان)", "Amount (toman)")}
                        <input type="number" min="1" required name="amount" />
                      </label>
                      <label>
                        {t("شناسه یکتای پرداخت", "Unique reference")}
                        <input name="reference" required />
                      </label>
                      <button className="addAction" disabled={busy}>
                        {t("ثبت پرداخت", "Record payment")}
                      </button>
                    </form>
                  )}
                </details>
              )}
            </article>
          );
        })}
    </section>
  );
}
