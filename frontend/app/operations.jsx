"use client";
import TaskBoard from "./task-board";
import { useEffect, useState } from "react";
export default function Operations({ api, run, t, profile }) {
  const [details,showDetails]=useState(null);
  function drill(metric,label){
    run(async()=>showDetails({label,metric,records:await api("management/dashboard/records/?days="+days+"&metric="+metric)}))
  }
  const [tasks, setTasks] = useState([]),
    [orders, setOrders] = useState([]),
    [summary, report] = useState(null),
    [days, period] = useState(1);
  async function load() {
    if (profile.is_staff) setTasks(await api("tasks/"));
    if (profile.is_manager || profile.is_supplier)
      setOrders(await api("purchase-orders/"));
    if (profile.is_manager)
      report(await api("management/dashboard/?days=" + days));
  }
  useEffect(() => {
    showDetails(null);
    run(load);
  }, [days, profile.username]);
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
      <h2>{t("میز کار هتل", "Hotel operations")}</h2>
      {summary && (
        <>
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
          <div className="grid">
            {[
              [t("ورودهای پیش رو", "Upcoming arrivals"), summary.arrivals],
              [t("خروج‌های پیش رو", "Upcoming departures"), summary.departures],
              [t("کارهای عقب افتاده", "Overdue tasks"), summary.overdue],
              [t("تأییدهای اخیر", "Recent approvals"), summary.approvals],
            ].map(([label, n],index) => (
              <article key={label}>
                {label}
                <h3><button onClick={()=>drill(["arrivals","departures","overdue","approvals"][index],label)}>{n}</button></h3>
              </article>
            ))}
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
                <h3><button onClick={()=>drill("nights",label)}>{n ?? "—"}</button></h3>
              </article>
            ))}
          </div>
          {details&&<section><h3>{details.label}</h3><p>{t("تا ۱۰۰ مورد","Up to 100 records")}</p>{!details.records.length&&t("موردی یافت نشد","No matching records.")}{details.records.map(row=><p key={row.id}><a href={["approvals","overdue"].includes(details.metric)?"#task-"+row.id:"#department"}>#{row.id} · {row.label}</a> · {row.detail}</p>)}</section>}
          <h3>{t("فعالیت کارکنان", "Staff activity")}</h3>
          {summary.staff_activity.map((row) => (
            <p key={row.actor__username + row.action}>
              {row.actor__username} · {row.action} · {row.count}
            </p>
          ))}
          <h3>{t("سفارش خرید", "Issue purchase order")}</h3>
          <form onSubmit={submit("purchase-orders/")}>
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
            <label>
              {t("شرح سفارش", "Description")}
              <input required name="description" />
            </label>
            <label>
              {t("مبلغ (تومان)", "Amount (toman)")}
              <input required name="amount_toman" type="number" min="1" />
            </label>
            <button>{t("ثبت سفارش", "Issue order")}</button>
          </form>
        </>
      )}
      {profile.is_staff && (
        <TaskBoard
          tasks={tasks}
          profile={profile}
          api={api}
          t={t}
          submit={submit}
        />
      )}
      {(profile.is_supplier || profile.is_manager) && (
        <>
          <h3>{t("سفارش‌ها", "Orders")}</h3>
          {!orders.length && t("سفارشی وجود ندارد", "No orders.")}
          {orders.map((o) => (
            <article key={o.id}>
              {o.description} · {o.amount_toman} · {o.status}{" "}
              {((profile.is_manager && o.status === "delivered") ||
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
          ))}
        </>
      )}
    </section>
  );
}
