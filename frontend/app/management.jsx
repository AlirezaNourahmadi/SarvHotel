"use client";
import { can } from "./team";
import { Export, Summary } from "./register-tools";
import Reception from "./reception";
import { categories } from "./explore";
import { useEffect, useState } from "react";
export default function Management({ api, run, t, profile, area, en }) {
  const perm = (op) => can(profile, area.split("/").pop() + "." + op);
  const [accounts, users] = useState([]);
  function remove(path) {
    if (confirm(t("این مورد حذف شود؟", "Delete record?")))
      run(async () => {
        await api(path, null, undefined, "DELETE");
        await load();
      });
  }
  const del = (r) =>
    perm("d") && (
      <button
        type="button"
        className="danger"
        onClick={() => remove(area + "/" + r.id + "/")}
      >
        {t("حذف رکورد", "Delete record")}
      </button>
    );
  const [stays, bookings] = useState([]);
  const [roster, setRoster] = useState([]);
  const [rows, setRows] = useState([]),
    [query, search] = useState(""),
    [amenities, setAmenities] = useState([]);
  const rooms = area === "management/rooms",
    staff = area === "management/staff",
    features = area === "management/amenities";
  const [sort, order] = useState("latest"),
    [status, filter] = useState("");
  const labels = rooms
    ? {
        ready: t("آماده", "Ready"),
        occupied: t("دارای مهمان", "Occupied"),
        cleaning: t("در نظافت", "Cleaning"),
        inactive: t("خارج از سرویس", "Inactive"),
      }
    : staff
      ? {
          MGMT: t("مدیر", "Manager"),
          RCPT: t("پذیرش", "Reception"),
          CLNR: t("خانه‌داری", "Housekeeping"),
          SVP: t("خدمات", "Service"),
        }
      : features
        ? {
            translated: t("دوزبانه", "Bilingual"),
            local: t("بدون ترجمه", "Untranslated"),
          }
        : area === "management/accounts"
          ? {
              manager: t("مدیر", "Manager"),
              team: t("کارکنان", "Staff"),
              other: t("سایر حساب‌ها", "Other accounts"),
            }
          : {
              open: t("باز", "Open"),
              assigned: t("واگذار شده", "Assigned"),
              closed: t("انجام شده", "Completed"),
            };
  const state = (r) =>
    rooms
      ? !r.is_available
        ? "inactive"
        : r.occupied
          ? "occupied"
          : r.cleaning
            ? "cleaning"
            : "ready"
      : staff
        ? r.role
        : features
          ? r.name_en
            ? "translated"
            : "local"
          : area === "management/accounts"
            ? r.is_manager
              ? "manager"
              : r.is_staff
                ? "team"
                : "other"
            : r.done
              ? "closed"
              : r.assigned_to
                ? "assigned"
                : "open";
  const filtered = rows.filter(
    (row) =>
      (!status || state(row) === status) &&
      Object.values(row).some(
        (v) =>
          typeof v !== "object" &&
          String(v).toLowerCase().includes(query.trim().toLowerCase()),
      ),
  );
  if (area !== "reception")
    filtered.sort((a, b) =>
      sort === "latest"
        ? b.id - a.id
        : sort === "first"
          ? a.id - b.id
          : (a.price_per_night || 0) - (b.price_per_night || 0),
    );
  function editor(row = {}) {
    const fields = staff
      ? [
          ["job_title", "عنوان شغلی دلخواه", "Job title"],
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
          if (body.account === "") delete body.account;
          if (rooms) {
            if (can(profile, "amenities.r"))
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
              search("");
              filter("");
              order("latest");
              form.reset();
              form.closest("details").open = false;
            }
            await load();
          });
        }}
      >
        {staff && profile.is_manager && !row.account && (
          <label>
            {t("اتصال حساب کارمند", "Link staff login")}
            <select name="account" defaultValue="">
              <option value="">{t("بدون اتصال", "Unlinked")}</option>
              {accounts
                .filter(
                  (u) => u.is_staff && !rows.some((r) => r.account === u.id),
                )
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.username}
                  </option>
                ))}
            </select>
          </label>
        )}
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
                !["job_title", "size", "view", "description"].includes(name)
              }
            />
          </label>
        ))}
        {!features && (
          <label>
            {staff
              ? t("گروه شغلی (بدون مجوز دسترسی)", "Position")
              : t("نوع اتاق", "Category")}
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
        <button className={row.id ? "" : "addAction"}>
          {row.id ? t("ذخیره", "Save") : t("افزودن", "Add")}
        </button>
      </form>
    );
  }
  async function load() {
    if (staff && profile.is_manager) users(await api("management/accounts/"));
    if (rooms && can(profile, "amenities.r"))
      setAmenities(await api("management/amenities/"));
    setRows(await api(area + "/"));
    if (profile.is_manager && area === "stay-services")
      bookings(
        (await api("reception/")).filter(
          (x) =>
            !x.cancelled_at &&
            !x.departed_at &&
            x.check_out >=
              new Intl.DateTimeFormat("sv-SE", {
                timeZone: "Asia/Tehran",
              }).format(new Date()),
        ),
      );
    if (can(profile, "services.u") && area === "stay-services")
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
    <article
      className={rooms || features || staff ? "entityRow" : ""}
      id={"booking-" + r.id}
      key={r.id}
    >
      {staff || features ? (
        <>
          <details name="recordEditor">
            <summary>
              {features
                ? r.name
                : r.first_name +
                  " " +
                  r.last_name +
                  " · " +
                  (r.job_title || labels[r.role])}
            </summary>
            <button
              className="dismiss"
              onClick={(e) => (e.currentTarget.closest("details").open = false)}
            >
              {t("بستن", "Close")} ×
            </button>
            {perm("u") && editor(r)}
            {del(r)}
            {staff &&
              profile.is_manager &&
              (r.account ? (
                <p>
                  {t("حساب متصل", "Linked login")} ·{" "}
                  {accounts.find((u) => u.id === r.account)?.username}
                </p>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const body = Object.fromEntries(
                      new FormData(e.currentTarget),
                    );
                    mutation(area + "/" + r.id + "/login/", body);
                  }}
                >
                  <h3>{t("ساخت حساب کارمند", "Create staff login")}</h3>
                  <label>
                    {t("نام کاربری", "Username")}
                    <input name="username" required autoComplete="off" />
                  </label>
                  <label>
                    {t("رمز عبور", "Password")}
                    <input
                      type="password"
                      name="password"
                      minLength={10}
                      required
                      autoComplete="new-password"
                    />
                  </label>
                  <button className="addAction">
                    {t("ایجاد حساب", "Create login")}
                  </button>
                </form>
              ))}
          </details>
          <bdi>{staff ? r.phone_number : r.name_en || "—"}</bdi>
          <span>{staff ? r.hire_date : "#" + r.id}</span>
          <span className="pill s1">{labels[state(r)]}</span>
          <button
            className="link"
            onClick={(e) =>
              (e.currentTarget.parentElement.querySelector("details").open =
                true)
            }
          >
            {perm("u") ? t("ویرایش", "Edit") : t("جزئیات", "Details")}
          </button>
        </>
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
              {(profile.is_reception || can(profile, "reception.u")) &&
                !r.cancelled_at &&
                !r.departed_at && (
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
                {[r.first_name, r.last_name].filter(Boolean).join(" ") ||
                  r.username}{" "}
                ·{" "}
                {r.is_manager
                  ? t("مدیر", "Manager")
                  : r.is_staff
                    ? t("کارمند", "Staff")
                    : t("غیرکارمند", "Non-staff")}
              </h3>
              {profile.is_manager && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (
                      !confirm(
                        t(
                          "نوع حساب تغییر کند؟ تخصیص‌های سفارشی قبلی پاک می‌شوند.",
                          "Change user role?",
                        ),
                      )
                    )
                      return;
                    mutation(
                      area + "/" + r.id + "/role/",
                      Object.fromEntries(new FormData(e.currentTarget)),
                    );
                  }}
                >
                  <label>
                    {t("نوع حساب پایه", "Account type")}
                    <select name="role" required defaultValue="">
                      <option disabled value="">
                        —
                      </option>
                      {[
                        "guest",
                        "staff",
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
                              staff: "کارمند با نقش سفارشی",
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
                    {t("تغییر نوع حساب", "Change account type")}
                  </button>
                </form>
              )}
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
                  <span>{(en && r.title_en) || r.title}</span>
                  <span className="hiddenLabel">
                    {" "}
                    · {r.capacity} {t("نفر", "guests")} ·{" "}
                    {r.is_available
                      ? t("فعال", "Active")
                      : t("غیرفعال", "Inactive")}
                  </span>
                </summary>
                <button
                  className="dismiss"
                  onClick={(e) =>
                    (e.currentTarget.closest("details").open = false)
                  }
                >
                  {t("بستن", "Close")} ×
                </button>
                {perm("u") && editor(r)}
                {del(r)}
                {r.images?.map((img) => (
                  <div key={img.id}>
                    <img
                      className="thumb"
                      alt={img.caption}
                      src={"/api/v1/photos/" + img.id + "/"}
                    />
                    {can(profile, "images.d") && (
                      <button
                        onClick={() =>
                          remove("management/images/" + img.id + "/")
                        }
                      >
                        {t("حذف عکس", "Remove photo")}
                      </button>
                    )}
                  </div>
                ))}
                {can(profile, "images.c") && (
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
                    <button className="addAction">
                      {t("افزودن تصویر", "Add photo")}
                    </button>
                  </form>
                )}
              </details>
              <span>
                #{r.id} · {r.capacity} {t("نفر", "guests")}
              </span>
              <p>
                {r.price_per_night?.toLocaleString(en ? "en" : "fa")}{" "}
                {t("تومان", "toman")}
              </p>
              <span
                className={
                  "pill " +
                  ({ inactive: "s3", ready: "s1", occupied: "s2" }[state(r)] ||
                    "")
                }
              >
                {labels[state(r)]}
              </span>
              <button
                className="link"
                onClick={(e) =>
                  (e.currentTarget.parentElement.querySelector("details").open =
                    true)
                }
              >
                {perm("u") ? t("ویرایش", "Edit") : t("جزئیات", "Details")}
              </button>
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
              <small>
                {t("رزرو", "Booking")} #{r.booking} · {t("اتاق", "Room")} #
                {r.room} ·{" "}
                {r.requested_at &&
                  new Date(r.requested_at).toLocaleString(en ? "en" : "fa")}
              </small>
              {can(profile, "services.u") && !r.done && (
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
              {r.done
                ? t("انجام شد", "Completed")
                : (can(profile, "services.u") ||
                    r.assigned_to === profile.id) && (
                    <button
                      onClick={() =>
                        mutation(area + "/" + r.id + "/complete/", {})
                      }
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
      {area === "stay-services" && (
        <section className="serviceIntro">
          <p>
            {t(
              "مهمان در حساب خود از روی رزرو درخواست نظافت، تعمیرات یا خشکشویی می‌دهد. مدیر آن را به کارمند واگذار می‌کند و کارمند پس از انجام، پایان خدمت را ثبت می‌کند.",
              "Guests request cleaning, maintenance or laundry from their booking. Managers assign each request and the assigned worker records completion.",
            )}
          </p>
          {profile.is_manager ? (
            stays.length ? (
              <details>
                <summary>
                  {t("＋ ثبت درخواست برای مهمان", "＋ Request for guest")}
                </summary>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const form = e.currentTarget,
                      body = Object.fromEntries(new FormData(form));
                    run(async () => {
                      await api("stay-services/", body);
                      form.reset();
                      form.closest("details").open = false;
                      search("");
                      filter("");
                      await load();
                    });
                  }}
                >
                  <label>
                    {t("رزرو باز", "Open booking")}
                    <select required name="booking">
                      <option value="">—</option>
                      {stays.map((x) => (
                        <option key={x.id} value={x.id}>
                          #{x.id} · {x.room_title || x.room} · {x.check_in} /{" "}
                          {x.check_out}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {t("نوع خدمت", "Service type")}
                    <select name="service_type">
                      <option value="cleaning">{t("نظافت", "Cleaning")}</option>
                      <option value="maintenance">
                        {t("تعمیرات", "Maintenance")}
                      </option>
                      <option value="laundry">{t("خشکشویی", "Laundry")}</option>
                    </select>
                  </label>
                  <label>
                    {t("توضیحات", "Description")}
                    <input name="description" />
                  </label>
                  <button className="addAction">
                    {t("ثبت درخواست", "Create request")}
                  </button>
                </form>
              </details>
            ) : (
              <p>
                {t(
                  "برای ثبت خدمت ابتدا یک رزرو باز لازم است.",
                  "An open booking is required.",
                )}
              </p>
            )
          ) : (
            !rows.length && (
              <p>
                {t(
                  "در حال حاضر درخواستی برای شما وجود ندارد.",
                  "There are no requests for you yet.",
                )}
              </p>
            )
          )}
        </section>
      )}
      {(staff || rooms || features) && perm("c") && (
        <details className="createRecord" name="recordEditor">
          <summary>
            {rooms
              ? t("＋ افزودن اتاق", "＋ Add room")
              : staff
                ? t("＋ افزودن کارمند", "＋ Add employee")
                : t("＋ افزودن امکان", "＋ Add amenity")}
          </summary>
          <button
            className="dismiss"
            onClick={(e) => (e.currentTarget.closest("details").open = false)}
          >
            {t("بستن", "Close")} ×
          </button>
          {editor()}
        </details>
      )}
      {area !== "reception" && (
        <Summary
          {...{ t, rows, state, labels, active: status, select: filter }}
        />
      )}
      <div className="recordTools">
        <label>
          {t("جست‌وجو در فهرست", "Search records")} · {filtered.length}
          <input
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        {area !== "reception" && (
          <>
            <select
              aria-label={t("مرتب‌سازی", "Sort")}
              value={sort}
              onChange={(e) => order(e.target.value)}
            >
              <option value="latest">{t("جدیدترین", "Newest")}</option>
              <option value="first">{t("قدیمی‌ترین", "Oldest")}</option>
              {rooms && (
                <option value="price">{t("کمترین نرخ", "Lowest rate")}</option>
              )}
            </select>
            <Export rows={filtered} t={t} />
          </>
        )}
      </div>
      {(rooms || staff || features) && (
        <div className="entityHead">
          {(rooms
            ? [
                t("نام اتاق", "Room"),
                t("شناسه و ظرفیت", "ID and capacity"),
                t("نرخ شبانه", "Nightly rate"),
              ]
            : staff
              ? [
                  t("نام و سمت", "Name and role"),
                  t("تلفن", "Phone"),
                  t("تاریخ استخدام", "Hired"),
                ]
              : [
                  t("امکان", "Amenity"),
                  t("انگلیسی", "English"),
                  t("شناسه", "ID"),
                ]
          )
            .concat([t("وضعیت", "Status"), t("عملیات", "Actions")])
            .map((x) => (
              <b key={x}>{x}</b>
            ))}
        </div>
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
