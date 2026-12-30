import Records from "./records";
import { useState, useEffect, useRef } from "react";

export function Finance({ api, run, t, profile, en, busy }) {
  const manager = profile.is_manager;
  const has = (k) => manager || profile.grants?.includes(k);
  const create =
    has("charges.c") && (profile.is_reception || has("reception.r"));
  const [charges, setCharges] = useState([]),
    [report, setReport] = useState([]),
    [active, setActive] = useState([]),
    [days, period] = useState(7);
  const key = useRef(null);
  const money = (n) =>
    Number(n).toLocaleString(en ? "en" : "fa") + " " + t("تومان", "toman");
  const labels = {
    charge: "هزینه مهمان",
    simulation: "پرداخت آزمایشی",
    procurement: "خرید هتل",
    recorded: "ثبت شده",
    issued: "صادر شده",
    accepted: "پذیرفته شده",
    delivered: "تحویل داده شده",
    received: "دریافت شده",
    void: "باطل",
    paid: "پرداخت شده",
    failed: "ناموفق",
    pending: "در انتظار",
    refunded: "بازپرداخت شده",
  };
  async function load() {
    const [items, groups, bookings] = await Promise.all([
      api("charges/"),
      has("finance.r") ? api("management/finance/?days=" + days) : [],
      create ? api("reception/") : [],
    ]);
    setCharges(items);
    setReport(groups);
    setActive(
      bookings.filter((b) => b.arrived_at && !b.departed_at && !b.cancelled_at),
    );
  }
  useEffect(() => {
    run(load);
  }, [days]);
  return (
    <section>
      {has("finance.r") && (
        <>
          <h3>{t("گزارش گردش مالی", "Financial activity")}</h3>
          <label>
            {t("روزهای گذشته", "Lookback days")}
            <select
              disabled={busy}
              value={days}
              onChange={(e) => period(+e.target.value)}
            >
              {[1, 7, 30].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <p>
            {t(
              "هزینه و خرید بر اساس تاریخ ثبت، پرداخت آزمایشی بر اساس آخرین تغییر. مبالغ تسویه بانکی نیستند.",
              "Charges and orders by creation date, simulations by last update. No bank settlement.",
            )}
          </p>
          {!report.length && <p>{t("بدون گردش", "No activity")}</p>}
          <div className="grid">
            {report.map((r) => (
              <article key={r.category + r.state}>
                <b>{t(labels[r.category], r.category)}</b>
                <p>
                  {t(labels[r.state], r.state)} × {r.count}
                </p>
                {money(r.amount_toman)}
              </article>
            ))}
          </div>
        </>
      )}
      {create && (
        <>
          <button
            disabled={!active.length}
            type="button"
            className="addAction"
            onClick={(e) =>
              e.currentTarget.nextElementSibling
                ?.querySelector("input,select")
                ?.focus()
            }
          >
            {t("افزودن هزینه برای اقامت جاری", "New in-house charge")}
          </button>
          {!active.length ? (
            <p>{t("اقامت فعالی وجود ندارد", "No checked-in guests")}</p>
          ) : (
            <form
              onChange={() => (key.current = null)}
              onSubmit={(e) => {
                e.preventDefault();
                const form = e.currentTarget,
                  values = Object.fromEntries(new FormData(form));
                key.current ??= crypto.randomUUID();
                run(async () => {
                  await api("charges/", { ...values, request_id: key.current });
                  form.reset();
                  key.current = null;
                  await load();
                });
              }}
            >
              <label>
                {t("رزرو", "Booking")}
                <select name="booking">
                  {active.map((b) => (
                    <option key={b.id} value={b.id}>
                      #{b.id} · {b.room_title} · {b.guest}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t("شرح هزینه", "Charge description")}
                <input name="description" required maxLength={180} />
              </label>
              <label>
                {t("مبلغ به تومان", "Amount in toman")}
                <input name="amount_toman" type="number" min={1} required />
              </label>
              <button className="addAction" disabled={busy}>
                {t("ثبت هزینه", "Record charge")}
              </button>
            </form>
          )}
        </>
      )}
      <h3>{t("ریز هزینه‌های مهمان", "Guest charges")}</h3>
      <Records
        t={t}
        rows={charges}
        state={(c) => (c.voided_at ? "void" : "recorded")}
        labels={en ? {} : labels}
        columns={[
          t("شرح هزینه", "Charge"),
          t("مبلغ", "Amount"),
          t("تاریخ", "Date"),
          t("وضعیت", "Status"),
        ]}
      >
        {(c) => (
          <article className="recordRow" key={c.id}>
            <b>
              #{c.booking} · {c.description}
            </b>
            <span>{money(c.amount_toman)}</span>
            <time>
              {new Date(c.created_at).toLocaleDateString(en ? "en" : "fa", {
                timeZone: "Asia/Tehran",
              })}
            </time>
            {c.voided_at ? (
              <span className="pill s3">{t("باطل شده", "Voided")}</span>
            ) : !has("charges.u") ? (
              <span className="pill s1">{t("ثبت شده", "Recorded")}</span>
            ) : (
              has("charges.u") && (
                <button
                  disabled={busy}
                  onClick={() => {
                    if (confirm(t("این هزینه باطل شود؟", "Void this charge?")))
                      run(async () => {
                        await api("charges/" + c.id + "/void/", {});
                        await load();
                      });
                  }}
                >
                  {t("ابطال", "Void")}
                </button>
              )
            )}
          </article>
        )}
      </Records>
    </section>
  );
}

export function Suppliers({ profile, t, api, run, busy }) {
  const [rows, setRows] = useState([]);
  async function load() {
    setRows(await api("management/suppliers/"));
  }
  useEffect(() => {
    run(load);
  }, []);
  return (
    <section>
      {(profile.is_manager || profile.grants?.includes("suppliers.c")) && (
        <>
          <button
            type="button"
            className="addAction"
            onClick={(e) =>
              e.currentTarget.nextElementSibling
                ?.querySelector("input,select")
                ?.focus()
            }
          >
            {t("افزودن تأمین‌کننده", "New supplier account")}
          </button>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget,
                values = Object.fromEntries(new FormData(form));
              run(async () => {
                await api("management/suppliers/", values);
                form.reset();
                await load();
              });
            }}
          >
            {[
              ["company", "شرکت", "Company"],
              ["username", "نام کاربری", "Username"],
              ["email", "ایمیل", "Email", "email"],
              ["password", "رمز عبور", "Password", "password"],
            ].map(([key, fa, eng, type]) => (
              <label key={key}>
                {t(fa, eng)}
                <input
                  name={key}
                  type={type || "text"}
                  required
                  autoComplete={type === "password" ? "new-password" : "off"}
                />
              </label>
            ))}
            <button className="addAction" disabled={busy}>
              {t("ثبت تأمین‌کننده", "Create supplier")}
            </button>
          </form>
        </>
      )}
      <Records
        t={t}
        rows={rows}
        columns={[
          t("شرکت", "Company"),
          t("نام کاربری", "Username"),
          t("ایمیل", "Email"),
          t("شناسه", "ID"),
        ]}
      >
        {(r) => (
          <article className="recordRow" key={r.id}>
            <b>{r.company}</b>
            <bdi>{r.username}</bdi>
            <bdi>{r.email}</bdi>
            <span>#{r.id}</span>
          </article>
        )}
      </Records>
    </section>
  );
}
