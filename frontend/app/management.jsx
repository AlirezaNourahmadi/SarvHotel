"use client";
import { useEffect, useState } from "react";
export default function Management({ api, run, t, profile }) {
  const [roster,setRoster]=useState([]);
  const [rows, setRows] = useState([]),
    [area, choose] = useState("stay-services");
  const areas = [["stay-services", t("خدمات", "Services")]];
  if (profile.is_reception || profile.is_manager)
    areas.push(["reception", t("پذیرش", "Front desk")]);
  if (profile.is_manager)
    areas.push(
      ["management/rooms", t("اتاق‌ها", "Room inventory")],
      ["management/accounts", t("کاربران", "Accounts")],
    );
  async function load() {
    setRows(await api(area + "/"));
    if(profile.is_manager && area==="stay-services")setRoster(await api("task-roster/"));
  }
  useEffect(() => {
    setRows([]);
    run(load);
  }, [area]);
  const mutation = (path, body) =>
    run(async () => {
      await api(path, body);
      await load();
    });
  return (
    <section id="department">
      <h2>{t("عملیات روزانه", "Daily operations")}</h2>
      <label>
        {t("بخش", "Department")}
        <select value={area} onChange={(e) => choose(e.target.value)}>
          {areas.map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
      </label>
      {area === "management/rooms" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            mutation(
              area + "/",
              Object.fromEntries(new FormData(e.currentTarget)),
            );
          }}
        >
          <label>
            {t("نام اتاق", "Room name")}
            <input required name="title" />
          </label>
          <label>
            {t("نوع اتاق", "Category")}
            <select name="room_type">
              <option value="suite_city">
                {t("سوئیت شهری", "City suite")}
              </option>
              <option value="lux_double">
                {t("دبل لوکس", "Deluxe double")}
              </option>
            </select>
          </label>
          <label>
            {t("قیمت هر شب", "Nightly rate")}
            <input type="number" min="1" required name="price_per_night" />
          </label>
          <button>{t("افزودن اتاق", "Add room")}</button>
        </form>
      )}
      {!rows.length && <p>{t("رکوردی ثبت نشده", "No records.")}</p>}
      {rows.map((r) => (
        <article key={r.id}>
          {area === "reception" ? (
            <>
              <h3>
                {t("رزرو", "Booking")} #{r.id}
              </h3>
              <p>
                {r.check_in} — {r.check_out}
              </p>
              {!r.cancelled_at && !r.departed_at && (
                <button
                  onClick={() =>
                    mutation(
                      area +
                        "/" +
                        r.id +
                        "/" +
                        (r.arrived_at ? "depart/" : "arrive/"),
                      {},
                    )
                  }
                >
                  {r.arrived_at
                    ? t("ثبت خروج", "Check out")
                    : t("ثبت ورود", "Check in")}
                </button>
              )}
            </>
          ) : area === "management/accounts" ? (
            <>
              <h3>{r.username}</h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  mutation(
                    area + "/" + r.id + "/role/",
                    Object.fromEntries(new FormData(e.currentTarget)),
                  );
                }}
              >
                <label>
                  {t("نقش جدید", "New role")}
                  <select name="role">
                    {[
                      "guest",
                      "cleaner",
                      "receptionist",
                      "supervisor",
                      "service_provider",
                      "manager",
                    ].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                <button>{t("تغییر نقش", "Change role")}</button>
              </form>
            </>
          ) : area === "management/rooms" ? (
            <>
              <h3>{r.title}</h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const values = Object.fromEntries(
                    new FormData(e.currentTarget),
                  );
                  run(async () => {
                    await api(
                      area + "/" + r.id + "/",
                      values,
                      undefined,
                      "PATCH",
                    );
                    await load();
                  });
                }}
              >
                <label>
                  {t("عنوان", "Title")}
                  <input name="title" defaultValue={r.title} />
                </label>
                <label>
                  {t("قیمت هر شب", "Nightly rate")}
                  <input
                    name="price_per_night"
                    type="number"
                    min="0"
                    defaultValue={r.price_per_night}
                  />
                </label>
                <button>{t("ذخیره", "Save room")}</button>
              </form>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const values = new FormData(e.currentTarget);
                  values.set("room", r.id);
                  run(async () => {
                    await api("management/images/", values);
                    await load();
                  });
                }}
              >
                <label>
                  {t("تصویر", "Room photo")}
                  <input
                    required
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    name="image"
                  />
                </label>
                <label>
                  {t("شرح تصویر", "Caption")}
                  <input name="caption" />
                </label>
                <button>{t("افزودن تصویر", "Add photo")}</button>
              </form>
              <p>
                {r.price_per_night} {t("تومان", "toman")}
              </p>
            </>
          ) : (
            <>
              <h3>
                {r.service_type} #{r.id}
              </h3>
              <p>{r.description}</p>
              {profile.is_manager&&!r.done&&<form onSubmit={e=>{e.preventDefault();mutation(area+"/"+r.id+"/assign/",Object.fromEntries(new FormData(e.currentTarget)))}}>
              <label>{t("مسئول خدمات","Service worker")}<select name="assignee" required defaultValue={r.assigned_to||""}><option value=""></option>{roster.map(worker=><option key={worker.id} value={worker.id}>{worker.username}</option>)}</select></label>
              <button>{t("واگذاری خدمت","Assign service")}</button></form>}
              {r.done ? (
                t("انجام شد", "Completed")
              ) : (
                <button
                  onClick={() => mutation(area + "/" + r.id + "/complete/", {})}
                >
                  {t("اتمام خدمت", "Complete service")}
                </button>
              )}
            </>
          )}
        </article>
      ))}
    </section>
  );
}
