"use client";
import Reception from "./reception";
import { categories } from "./explore";
import { useEffect, useState } from "react";
export default function Management({ api, run, t, profile, area, en }) {
  const [roster, setRoster] = useState([]);
  const [rows, setRows] = useState([]),
    [query, search] = useState(""),
    [amenities, setAmenities] = useState([]);
  const rooms = area === "management/rooms",
    staff = area === "management/staff",
    features = area === "management/amenities";
  const filtered = rows.filter((row) =>
    Object.values(row).some(
      (v) =>
        typeof v !== "object" &&
        String(v).toLowerCase().includes(query.trim().toLowerCase()),
    ),
  );
  function editor(row = {}) {
    const fields = staff
      ? [
          ["first_name", "نام", "First name"],
          ["last_name", "نام خانوادگی", "Last name"],
          ["email", "ایمیل", "Email", "email"],
          ["phone_number", "تلفن", "Phone", "tel"],
          ["hire_date", "تاریخ استخدام", "Hire date", "date"],
        ]
      : features
        ? [
            ["name", "نام امکان", "Amenity name"],
            ["name_en", "نام انگلیسی", "English amenity"],
          ]
        : [
            ["title", "نام اتاق", "Room name"],
            ["price_per_night", "نرخ شبانه (تومان)", "Nightly rate", "number"],
            ["capacity", "ظرفیت", "Capacity", "number"],
            ["size", "مساحت (متر مربع)", "Area (m²)", "number"],
            ["bed_type", "نوع تخت", "Bed type"],
            ["view", "چشم‌انداز", "View"],
            ["description", "شرح", "Description"],
            ["title_en", "نام انگلیسی", "English room name"],
            ["description_en", "شرح انگلیسی", "English description"],
            ["view_en", "چشم‌انداز انگلیسی", "English view"],
            ["bed_type_en", "تخت به انگلیسی", "English bed type"],
          ];
    const types = staff
      ? {
          RCPT: ["پذیرش", "Reception"],
          CLNR: ["خانه‌داری", "Housekeeping"],
          MGMT: ["مدیر", "Manager"],
          SVP: ["خدمات", "Service"],
        }
      : categories;
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget,
            data = new FormData(form),
            body = Object.fromEntries(data);
          if (rooms) {
            body.amenity_ids = data.getAll("amenity_ids");
            body.is_available = data.has("is_available");
            if (!body.size) body.size = null;
          }
          run(async () => {
            await api(
              area + "/" + (row.id ? row.id + "/" : ""),
              body,
              undefined,
              row.id ? "PATCH" : "POST",
            );
            if (!row.id) {
              form.reset();
              form.closest("details").open = false;
            }
            await load();
          });
        }}
      >
        {fields.map(([name, fa, eng, type]) => (
          <label key={name}>
            {t(fa, eng)}
            <input
              name={name}
              type={type || "text"}
              min={type === "number" ? 1 : undefined}
              defaultValue={row[name] ?? ""}
              required={
                !name.endsWith("_en") &&
                !["size", "view", "description"].includes(name)
              }
            />
          </label>
        ))}
        {!features && (
          <label>
            {staff ? t("سمت", "Position") : t("نوع اتاق", "Category")}
            <select
              name={staff ? "role" : "room_type"}
              defaultValue={row.role || row.room_type}
            >
              {Object.entries(types).map(([k, v]) => (
                <option key={k} value={k}>
                  {t(...v)}
                </option>
              ))}
            </select>
          </label>
        )}
        {rooms && (
          <>
            <label>
              <input
                type="checkbox"
                name="is_available"
                defaultChecked={row.is_available ?? true}
              />
              {t("قابل رزرو", "Available")}
            </label>
            {amenities.map((a) => (
              <label key={a.id}>
                <input
                  type="checkbox"
                  name="amenity_ids"
                  value={a.id}
                  defaultChecked={row.amenities?.some((x) => x.id === a.id)}
                />
                {(en && a.name_en) || a.name}
              </label>
            ))}
          </>
        )}
        <button>{row.id ? t("ذخیره", "Save") : t("افزودن", "Add")}</button>
      </form>
    );
  }
  async function load() {
    if (rooms) setAmenities(await api("management/amenities/"));
    setRows(await api(area + "/"));
    if (profile.is_manager && area === "stay-services")
      setRoster(await api("task-roster/"));
  }
  useEffect(() => {
    setRows([]);
    run(load);
  }, [area]);
  useEffect(() => {
    if (rows.length && location.hash)
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, [rows]);
  const mutation = (path, body) =>
    run(async () => {
      await api(path, body);
      await load();
    });
  const renderRecord = (r) => (
    <article id={"booking-" + r.id} key={r.id}>
      {staff || features ? (
        <details name="recordEditor">
          <summary>
            {features
              ? r.name
              : r.first_name + " " + r.last_name + " · " + r.role}
          </summary>
          <button
            className="dismiss"
            onClick={(e) => (e.currentTarget.closest("details").open = false)}
          >
            {t("بستن", "Close")} ×
          </button>
          {editor(r)}
        </details>
      ) : (
        <>
          {" "}
          {area === "reception" ? (
            <>
              <h3>
                {t("رزرو", "Booking")} #{r.id}
              </h3>
              <p>
                {r.check_in} — {r.check_out}
              </p>
              <b>
                {r.cancelled_at
                  ? t("لغو شده", "Cancelled")
                  : r.departed_at
                    ? t("خارج شده", "Departed")
                    : r.arrived_at
                      ? t("مقیم", "In house")
                      : t("رزرو شده", "Reserved")}
              </b>{" "}
              {r.room_title || r.room} · {t("شناسه مهمان", "Guest ID")}{" "}
              {r.guest}
              {profile.is_manager && (
                <p>
                  {t("مبلغ رزرو (تومان)", "Booked (toman)")} ·{" "}
                  {r.quoted_total_toman ?? "—"} ·{" "}
                  {t("پرداخت آزمایشی", "Simulated payment")} ·{" "}
                  {r.simulated_state || "—"}
                </p>
              )}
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
              <h3>
                {r.username} ·{" "}
                {r.is_manager
                  ? t("مدیر", "Manager")
                  : r.is_staff
                    ? t("کارمند", "Staff")
                    : t("غیرکارمند", "Non-staff")}
              </h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (
                    !confirm(t("نقش این کاربر تغییر کند؟", "Change user role?"))
                  )
                    return;
                  mutation(
                    area + "/" + r.id + "/role/",
                    Object.fromEntries(new FormData(e.currentTarget)),
                  );
                }}
              >
                <label>
                  {t("نقش جدید", "New role")}
                  <select name="role" required defaultValue="">
                    <option disabled value="">
                      —
                    </option>
                    {[
                      "guest",
                      "cleaner",
                      "receptionist",
                      "supervisor",
                      "service_provider",
                      "manager",
                    ].map((x) => (
                      <option key={x} value={x}>
                        {t(
                          {
                            guest: "مهمان",
                            cleaner: "خانه‌داری",
                            supervisor: "سرپرست",
                            receptionist: "پذیرش",
                            service_provider: "خدمات",
                            manager: "مدیر",
                          }[x],
                          x,
                        )}
                      </option>
                    ))}
                  </select>
                </label>
                <button disabled={r.id === profile.id}>
                  {t("تغییر نقش", "Change role")}
                </button>
              </form>
            </>
          ) : area === "management/rooms" ? (
            <>
              <details name="recordEditor">
                <summary>
                  {(r.images?.[0] || r.demo_photo) && (
                    <img
                      className="thumb"
                      alt=""
                      src={
                        r.images?.[0]
                          ? "/api/v1/photos/" + r.images[0].id + "/"
                          : r.demo_photo
                      }
                    />
                  )}
                  {(en && r.title_en) || r.title} · {r.capacity}{" "}
                  {t("نفر", "guests")} ·{" "}
                  {r.is_available
                    ? t("فعال", "Active")
                    : t("غیرفعال", "Inactive")}
                </summary>
                <button
                  className="dismiss"
                  onClick={(e) =>
                    (e.currentTarget.closest("details").open = false)
                  }
                >
                  {t("بستن", "Close")} ×
                </button>
                {editor(r)}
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
              </details>
              <p>
                {r.price_per_night?.toLocaleString(en ? "en" : "fa")}{" "}
                {t("تومان", "toman")}
              </p>
            </>
          ) : (
            <>
              <h3>
                {t(
                  {
                    cleaning: "نظافت",
                    maintenance: "تعمیرات",
                    laundry: "خشکشویی",
                  }[r.service_type] || r.service_type,
                  r.service_type,
                )}{" "}
                #{r.id}
              </h3>
              <p>{r.description}</p>
              {profile.is_manager && !r.done && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    mutation(
                      area + "/" + r.id + "/assign/",
                      Object.fromEntries(new FormData(e.currentTarget)),
                    );
                  }}
                >
                  <label>
                    {t("مسئول خدمات", "Service worker")}
                    <select
                      name="assignee"
                      required
                      defaultValue={r.assigned_to || ""}
                    >
                      <option value=""></option>
                      {roster.map((worker) => (
                        <option key={worker.id} value={worker.id}>
                          {worker.username}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button>{t("واگذاری خدمت", "Assign service")}</button>
                </form>
              )}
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
        </>
      )}
    </article>
  );
  return (
    <section
      id="department"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          const box = e.target.closest("details");
          if (box) {
            box.open = false;
            box.querySelector("summary")?.focus();
          }
        }
      }}
    >
      <label>
        {t("جست‌وجو در فهرست", "Search records")} · {filtered.length}
        <input
          type="search"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </label>
      {(staff || rooms || features) && (
        <details name="recordEditor">
          <summary>{t("＋ افزودن مورد جدید", "＋ Add new record")}</summary>
          <button
            className="dismiss"
            onClick={(e) => (e.currentTarget.closest("details").open = false)}
          >
            {t("بستن", "Close")} ×
          </button>
          {editor()}
        </details>
      )}
      {!filtered.length && <p>{t("موردی پیدا نشد", "No records found")}</p>}
      {area === "reception" ? (
        <Reception rows={filtered} t={t} en={en}>
          {renderRecord}
        </Reception>
      ) : (
        filtered.map(renderRecord)
      )}
    </section>
  );
}
