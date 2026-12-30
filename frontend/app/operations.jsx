"use client";
import Records from "./records";
import { BedDouble, LogIn, LogOut, ListChecks } from "lucide-react";
import TaskBoard from "./task-board";
import { useEffect, useState } from "react";
export default function Operations({ api, run, t, profile, tab, go, en }) {
  const [incoming, setIncoming] = useState([]);
  const [details, showDetails] = useState(null);
  function drill(metric, label) {
    run(async () => {
      showDetails({
        label,
        metric,
        records: await api(
          "management/dashboard/records/?days=" + days + "&metric=" + metric,
        ),
      });
      requestAnimationFrame(() =>
        document.querySelector("#reportDetail")?.scrollIntoView(),
      );
    });
  }
  const [tasks, setTasks] = useState([]),
    [orders, setOrders] = useState([]),
    [summary, report] = useState(null),
    [days, period] = useState(1);
  async function load() {
    if (!tab)
      setIncoming(
        await api(
          "management/dashboard/records/?days=" + days + "&metric=arrivals",
        ),
      );
    if (tab === "tasks") setTasks(await api("tasks/"));
    if (tab === "orders" || !tab) setOrders(await api("purchase-orders/"));
    if (
      tab === "orders" &&
      !profile.is_manager &&
      profile.grants?.includes("orders.c") &&
      profile.grants?.includes("suppliers.r")
    )
      report({ suppliers: await api("management/suppliers/") });
    if (profile.is_manager && tab !== "tasks")
      report(await api("management/dashboard/?days=" + days));
  }
  useEffect(() => {
    showDetails(null);
    run(load);
  }, [days, profile.username]);
  useEffect(() => {
    if (tasks.length && location.hash)
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, [tasks]);
  const submit = (path, transform) => (e) => {
    e.preventDefault();
    const form = e.currentTarget,
      values = Object.fromEntries(new FormData(form));
    run(async () => {
      await api(path, transform ? transform(values) : values);
      await load();
      form.reset();
    });
  };
  return (
    <section>
      {summary && !tab && (
        <>
          <div className="reportTools">
            {" "}
            <label>
              {t("بازه گزارش", "Report period")}
              <select value={days} onChange={(e) => period(+e.target.value)}>
                {[1, 7, 30].map((n) => (
                  <option key={n} value={n}>
                    {n} {t("روز", "days")}
                  </option>
                ))}
              </select>
            </label>
            <button
              disabled={days !== summary.period_days}
              onClick={() => {
                const metrics = {
                  period_days: summary.period_days,
                  arrivals: summary.arrivals,
                  departures: summary.departures,
                  overdue: summary.overdue,
                  approvals: summary.approvals,
                  ...summary.room_metrics,
                };
                const a = document.createElement("a");
                a.href =
                  "data:text/csv;charset=utf-8," +
                  encodeURIComponent(
                    Object.keys(metrics).join(",") +
                      "\n" +
                      Object.values(metrics).join(","),
                  );
                a.download = "sarv-" + summary.period_days + ".csv";
                a.click();
              }}
            >
              {t("خروجی گزارش", "Export report")} CSV
            </button>
          </div>
          <div className="metrics">
            <button
              className="occupancy"
              onClick={() => drill("nights", t("شب‌های رزرو", "Room nights"))}
            >
              <BedDouble />
              {t("اشغال اتاق‌ها", "Occupancy")}
              <b>{summary.room_metrics.occupancy_percent ?? "—"}%</b>
              <progress
                max="100"
                value={summary.room_metrics.occupancy_percent ?? 0}
              />
              {summary.room_metrics.sold_nights} /{" "}
              {summary.room_metrics.available_nights}
            </button>
            {[
              [LogIn, "arrivals", t("ورودهای پیش رو", "Upcoming arrivals")],
              [
                LogOut,
                "departures",
                t("خروج‌های پیش رو", "Upcoming departures"),
              ],
              [ListChecks, "overdue", t("کارهای عقب افتاده", "Overdue tasks")],
            ].map(([Icon, key, label]) => (
              <button key={key} onClick={() => drill(key, label)}>
                <Icon />
                {label}
                <b>{summary[key].toLocaleString(en ? "en" : "fa")}</b>
              </button>
            ))}
          </div>
          <div className="trend">
            <section>
              <h3>{t("روند اشغال هتل", "Occupancy forecast")}</h3>
              <div>
                {summary.week?.map(({ day, value }) => (
                  <div key={day}>
                    <span>{value == null ? "—" : Math.round(value) + "%"}</span>
                    <i style={{ height: (value || 0) + "px" }} />
                    {new Date(day + "T12:00:00").toLocaleDateString(
                      en ? "en" : "fa",
                      { weekday: "short" },
                    )}
                  </div>
                ))}
              </div>
            </section>
            <section>
              <h3>{t("در انتظار رسیدگی", "Needs attention")}</h3>
              <button
                onClick={() =>
                  drill("overdue", t("کارهای عقب افتاده", "Overdue tasks"))
                }
              >
                {t("پیگیری کارها", "Review queue")} · {summary.overdue}
              </button>
              <button onClick={() => go("/dashboard/reception")}>
                {t("بررسی ورودها", "Review arrivals")} · {summary.arrivals}
              </button>
              <button onClick={() => go("/dashboard/orders")}>
                {t("سفارش‌های باز", "Open orders")} ·{" "}
                {orders.filter((o) => o.status !== "received").length}
              </button>
              <button
                onClick={() =>
                  drill("approvals", t("تأییدهای اخیر", "Recent approvals"))
                }
              >
                {t("تأییدهای اخیر", "Recent approvals")} · {summary.approvals}
              </button>
            </section>
          </div>
          <h3>{t("ورودهای نزدیک", "Arriving soon")}</h3>
          <div className="upcoming">
            {incoming.length === 0 ? (
              <p>
                {t(
                  "در این بازه ورودی ثبت نشده است",
                  "No arrivals in this period",
                )}
              </p>
            ) : (
              incoming.slice(0, 5).map((r) => (
                <button
                  key={r.id}
                  onClick={() => go("/dashboard/reception#booking-" + r.id)}
                >
                  <b>#{r.id}</b>
                  <span>{r.label}</span>
                  <span>{r.detail}</span>
                  {t("جزئیات", "Details")}
                </button>
              ))
            )}
          </div>
          <div className="grid">
            {[
              [
                t("اشغال اتاق (%)", "Occupancy (%)"),
                summary.room_metrics.occupancy_percent,
              ],
              [
                t("متوسط نرخ رزرو (تومان)", "Booked ADR (toman)"),
                summary.room_metrics.booked_adr_toman,
              ],
              [
                t("درآمد رزرو به ازای اتاق (تومان)", "Booked RevPAR (toman)"),
                summary.room_metrics.booked_revpar_toman,
              ],
            ].map(([label, n]) => (
              <article key={label}>
                {label}
                <h3>
                  <button onClick={() => drill("nights", label)}>
                    {n == null
                      ? "—"
                      : Number(n).toLocaleString(en ? "en" : "fa")}
                  </button>
                </h3>
              </article>
            ))}
          </div>
          {details && (
            <section id="reportDetail">
              <h3>{details.label}</h3>
              <p>{t("تا ۱۰۰ مورد", "Up to 100 records")}</p>
              {!details.records.length &&
                t("موردی یافت نشد", "No matching records.")}
              {details.records.map((row) => (
                <p key={row.id}>
                  <a
                    onClick={(e) => {
                      e.preventDefault();
                      go(e.currentTarget.getAttribute("href"));
                    }}
                    href={
                      ["approvals", "overdue"].includes(details.metric)
                        ? "/dashboard/tasks#task-" + row.id
                        : "/dashboard/reception#booking-" + row.id
                    }
                  >
                    #{row.id} · {row.label}
                  </a>{" "}
                  · {row.detail}
                </p>
              ))}
            </section>
          )}
          <button onClick={() => go("/dashboard/performance")}>
            {t("عملکرد و حقوق کارکنان", "Employee performance and pay")}
          </button>
          <h3>{t("فعالیت کارکنان", "Staff activity")}</h3>
          <div className="activityGrid">
            {!summary.staff_activity.length && (
              <p>
                {t(
                  "در این بازه فعالیتی ثبت نشده است.",
                  "No staff events during this period.",
                )}
              </p>
            )}
            {Object.entries(
              summary.staff_activity.reduce((groups, r) => {
                (groups[r.actor__username] ??= []).push(r);
                return groups;
              }, Object.create(null)),
            ).map(([user, rows]) => {
              const name =
                  [rows[0].actor__first_name, rows[0].actor__last_name]
                    .filter(Boolean)
                    .join(" ") || user,
                total = rows.reduce((n, r) => n + r.count, 0);
              return (
                <article key={user}>
                  <header>
                    <i>{name[0]}</i>
                    <b>{name}</b>
                    <small>
                      {total.toLocaleString(en ? "en" : "fa")}{" "}
                      {t("فعالیت", "events")}
                    </small>
                  </header>
                  {rows.map((r) => (
                    <div key={r.action} className={"eventBar " + r.action}>
                      <span>
                        {t(
                          {
                            assign: "واگذاری",
                            assigned: "واگذاری",
                            approve: "تأیید",
                            submit: "تحویل",
                            return: "برگشت",
                            reassign: "واگذاری دوباره",
                          }[r.action] || r.action,
                          r.action,
                        )}
                      </span>
                      <div>
                        <i style={{ width: (100 * r.count) / total + "%" }} />
                      </div>
                      <b>{r.count.toLocaleString(en ? "en" : "fa")}</b>
                    </div>
                  ))}
                </article>
              );
            })}
          </div>
        </>
      )}
      {summary && tab === "orders" && (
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
            {t("افزودن سفارش خرید", "Issue purchase order")}
          </button>
          <form
            onSubmit={submit("purchase-orders/", (values) => {
              if (!values.budget_toman) delete values.budget_toman;
              return values;
            })}
          >
            <label>
              {t("تأمین‌کننده", "Supplier")}
              <select name="supplier">
                {summary.suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.company}
                  </option>
                ))}
              </select>
            </label>
            {profile.is_manager && (
              <>
                <label>
                  {t("مسئول خرید", "Buyer")}
                  <select name="buyer" defaultValue={profile.id}>
                    {summary.staff.map((u) => (
                      <option key={u.id} value={u.id}>
                        {[u.first_name, u.last_name]
                          .filter(Boolean)
                          .join(" ") || u.username}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {t("بودجه مصوب (تومان)", "Allocated budget (toman)")}
                  <input
                    type="number"
                    min="1"
                    name="budget_toman"
                    placeholder={t("تخصیص نیافته", "Unallocated")}
                  />
                </label>
              </>
            )}
            <label>
              {t("شرح سفارش", "Description")}
              <input required name="description" />
            </label>
            <label>
              {t("مبلغ (تومان)", "Amount (toman)")}
              <input required name="amount_toman" type="number" min="1" />
            </label>
            <button className="addAction">
              {t("ثبت سفارش", "Issue order")}
            </button>
          </form>
        </>
      )}
      {tab === "tasks" && (
        <TaskBoard
          tasks={tasks}
          profile={profile}
          api={api}
          t={t}
          submit={submit}
        />
      )}
      {tab === "orders" && (
        <>
          <h3>{t("سفارش‌ها", "Orders")}</h3>
          <Records
            rows={orders}
            t={t}
            state={(o) => o.status}
            labels={
              en
                ? {}
                : {
                    issued: "صادر شده",
                    accepted: "پذیرفته شده",
                    delivered: "تحویل داده شده",
                    received: "دریافت شده",
                  }
            }
            columns={[
              t("شرح سفارش", "Order"),
              t("مبلغ", "Amount"),
              t("وضعیت", "Status"),
              t("عملیات", "Actions"),
            ]}
          >
            {(o) => (
              <article key={o.id} className="recordRow">
                <div>
                  <b>{o.description}</b>
                  <small>{o.company}</small>
                  {!profile.is_supplier && (
                    <>
                      <small>
                        {t("مسئول خرید", "Buyer")} ·{" "}
                        {o.buyer_name || t("ثبت نشده", "Not recorded")}
                      </small>
                      <small>
                        {t("ثبت‌کننده", "Created by")} · {o.creator}
                      </small>
                    </>
                  )}
                </div>
                <span>
                  {Number(o.amount_toman).toLocaleString(en ? "en" : "fa")}{" "}
                  {t("تومان", "toman")}
                  {!profile.is_supplier && (
                    <small>
                      {t("بودجه", "Budget")} ·{" "}
                      {o.budget_toman
                        ? Number(o.budget_toman).toLocaleString(
                            en ? "en" : "fa",
                          )
                        : t("تخصیص نیافته", "Unallocated")}
                      {o.budget_toman && (
                        <small>
                          {t("مانده", "Remaining")} ·{" "}
                          {(o.budget_toman - o.amount_toman).toLocaleString(
                            en ? "en" : "fa",
                          )}
                        </small>
                      )}
                    </small>
                  )}
                </span>
                <span
                  className={
                    "pill " +
                    ({ received: "s1", delivered: "s2" }[o.status] || "")
                  }
                >
                  {t(
                    {
                      issued: "صادر شده",
                      accepted: "پذیرفته شده",
                      delivered: "تحویل داده شده",
                      received: "دریافت شده",
                    }[o.status],
                    o.status,
                  )}
                </span>
                {(((profile.is_manager ||
                  profile.grants?.includes("orders.u")) &&
                  o.status === "delivered") ||
                  (profile.is_supplier &&
                    ["issued", "accepted"].includes(o.status))) && (
                  <button
                    onClick={() =>
                      run(async () => {
                        await api("purchase-orders/" + o.id + "/advance/", {
                          status: {
                            issued: "accepted",
                            accepted: "delivered",
                            delivered: "received",
                          }[o.status],
                        });
                        await load();
                      })
                    }
                  >
                    {t("ثبت مرحله بعد", "Confirm next step")}
                  </button>
                )}
              </article>
            )}
          </Records>
        </>
      )}
    </section>
  );
}
