"use client";
import { Content, imageUrl } from "./site";
import { Jalali } from "./jalali";
import { useState, useEffect, useRef } from "react";
import {
  CalendarDays,
  Users,
  ChevronDown,
  Search,
  SlidersHorizontal,
  ArrowUpDown,
  Maximize2,
  BedDouble,
  ArrowLeft,
  ArrowRight,
  X,
  Minus,
  Plus,
  Heart,
  MapPin,
  Globe2,
  UserRound,
  TreePine,
  Images,
  ChevronRight,
} from "lucide-react";

export const categories = {
  twin: ["تویین", "Twin"],
  lux_double: ["دبل لوکس", "Deluxe double"],
  junior_suite: ["جونیور سوئیت", "Junior suite"],
  family_suite: ["سوئیت خانوادگی", "Family suite"],
  suite_city: ["سوئیت شهری", "City suite"],
  royal_king: ["رویال کینگ", "Royal king"],
  single_modern: ["سینگل مدرن", "Modern single"],
};
const features = {
  "Wi-Fi": "وای‌فای",
  AC: "تهویه مطبوع",
  Safe: "گاوصندوق",
  Minibar: "مینی‌بار",
  Balcony: "بالکن",
};
const demo = {
  "/sarv.jpg": [
    "اتاق دبل سرو",
    "Courtyard Double",
    "Double bed",
    "Courtyard",
    "A quiet room for two with morning light overlooking the courtyard.",
  ],
  "/anar.jpg": [
    "سوئیت انار",
    "Garden Suite",
    "Double and sofa bed",
    "Garden",
    "A private sitting area beside the window for a slow afternoon.",
  ],
  "/narenj.jpg": [
    "سوئیت خانوادگی نارنج",
    "Family Suite",
    "Two double beds",
    "City",
    "Two sleeping spaces and a family lounge for longer stays.",
  ],
};
const initial = {
  arrival: "",
  departure: "",
  adults: 2,
  children: 0,
  types: [],
  amenities: [],
  price_min: "",
  price_max: "",
  sort: "",
};
const nextDate = (day) =>
  new Date(Date.parse(day) + 86400000).toISOString().slice(0, 10);
function toggle(list, id) {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}
function photos(room) {
  return [
    ...room.images.map((i) => "/api/v1/photos/" + i.id + "/"),
    ...(room.demo_photo ? [room.demo_photo] : []),
  ];
}
function Photo({ room, index = 0, title }) {
  const [failed, fail] = useState(false);
  const url = photos(room)[index];
  if (!url || failed)
    return (
      <div className="missing">
        <Images /> {title}
      </div>
    );
  return <img alt={title} src={url} onError={() => fail(true)} />;
}
export function Explore({
  site,
  login,
  go,
  api,
  run,
  busy,
  session,
  t,
  en,
  language,
  book,
}) {
  const [catalog, inventory] = useState([]),
    [rows, results] = useState(null),
    [q, set] = useState(initial),
    [panel, open] = useState(""),
    [room, choose] = useState(null),
    [slide, show] = useState(0),
    [favorites, save] = useState([]),
    [savedOnly, filterSaved] = useState(false),
    [error, warn] = useState("");
  const [failedLoad, setFailedLoad] = useState(false);
  const [applied, setApplied] = useState(null);
  const resume = useRef(null);
  useEffect(() => {
    if (!login && session && resume.current) {
      detail(resume.current);
      resume.current = null;
    }
  }, [session, login]);
  const modal = useRef(null),
    request = useRef(0);
  const num = (n) => new Intl.NumberFormat(en ? "en" : "fa").format(n);
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Tehran",
  }).format(new Date());
  const [chosenCalendar, chooseCalendar] = useState(null);
  const calendar = chosenCalendar || (en ? "gregory" : "persian");
  const date = (d) =>
    d
      ? new Intl.DateTimeFormat(en ? "en-GB" : "fa-IR", {
          calendar,
          day: "numeric",
          month: "long",
          year: "numeric",
          timeZone: "UTC",
        }).format(new Date(d))
      : t("انتخاب تاریخ", "Choose date");
  const title = (r) =>
    (en && r.title_en) ||
    demo[r.demo_photo]?.[en ? 1 : 0] ||
    r.title ||
    categories[r.room_type]?.[+en];
  const amenity = (a) =>
    en ? a.name_en || a.name : features[a.name] || a.name;
  const types = [...new Set(catalog.map((r) => r.room_type))];
  const amenities = [
    ...new Map(
      catalog.flatMap((r) => r.amenities).map((a) => [a.id, a]),
    ).values(),
  ];
  const ages = Array.from({ length: q.children }, (_, i) => q.ages?.[i] ?? "");
  const nightly = Number(room?.price_per_night || 0);
  const childFee =
    ages.filter((a) => Number(a) >= 6).length * Math.floor(nightly / 10);
  const guests = q.adults + q.children;
  const nights =
    q.arrival && q.departure
      ? (Date.parse(q.departure) - Date.parse(q.arrival)) / 86400000
      : 0;
  const visible = savedOnly
    ? (rows || []).filter((r) => favorites.includes(r.id))
    : rows || [];
  const count =
    q.types.length +
    q.amenities.length +
    Number(!!(q.price_min || q.price_max));
  const update = (patch) => set((prev) => ({ ...prev, ...patch }));
  const invalid = () =>
    q.arrival && q.arrival < today
      ? t("تاریخ ورود گذشته است", "Arrival is in the past")
      : !!q.arrival !== !!q.departure ||
          nights < 0 ||
          (q.arrival && nights === 0)
        ? t(
            "تاریخ ورود و خروج را به ترتیب انتخاب کنید",
            "Choose arrival and a later departure",
          )
        : q.price_max && Number(q.price_min) > Number(q.price_max)
          ? t("بازه قیمت معتبر نیست", "Invalid price range")
          : "";
  async function search(filters, scroll = true) {
    const id = ++request.current;
    const params = new URLSearchParams();
    for (const k of [
      "arrival",
      "departure",
      "adults",
      "children",
      "price_min",
      "price_max",
      "sort",
    ])
      if (filters[k] !== "") params.set(k, filters[k]);
    filters.types.forEach((v) => params.append("room_type", v));
    filters.amenities.forEach((v) => params.append("amenities", v));
    await run(async () => {
      const data = await api("rooms/?" + params);
      if (id !== request.current) return;
      results(data);
      setApplied(filters);
      open("");
      warn("");
      if (scroll)
        document.getElementById("rooms").scrollIntoView({ block: "start" });
    });
  }
  function loadCatalog() {
    setFailedLoad(false);
    run(async () => {
      try {
        const data = await api("rooms/");
        inventory(data);
        if (!request.current) results(data);
      } catch (err) {
        setFailedLoad(true);
        throw err;
      }
    });
  }
  useEffect(() => {
    if (login || rows !== null) return;
    loadCatalog();
    try {
      save(JSON.parse(localStorage.getItem("sarv-favorites") || "[]"));
    } catch {}
  }, [login]);
  function favorite(id) {
    const list = toggle(favorites, id);
    save(list);
    try {
      localStorage.setItem("sarv-favorites", JSON.stringify(list));
    } catch {}
  }
  function apply(e) {
    e?.preventDefault();
    if (invalid()) {
      warn(invalid());
      return;
    }
    search(q);
  }
  function reset() {
    set({ ...initial, adults: 1 });
    filterSaved(false);
    request.current++;
    setApplied(null);
    results(catalog);
    open("");
    warn("");
  }
  function dates(inDialog = false) {
    return ["arrival", "departure"].map((k, i) => (
      <div className="dateField" key={k}>
        <CalendarDays />
        <span>
          {inDialog
            ? i
              ? t("خروج", "Departure")
              : t("ورود", "Arrival")
            : i
              ? t("تاریخ خروج", "Search departure")
              : t("تاریخ ورود", "Search arrival")}
          <b>{date(q[k])}</b>
        </span>
        <input
          aria-label={
            inDialog
              ? i
                ? t("خروج", "Departure")
                : t("ورود", "Arrival")
              : i
                ? t("تاریخ خروج", "Search departure")
                : t("تاریخ ورود", "Search arrival")
          }
          type="text"
          tabIndex={-1}
          autoComplete="off"
          min={i && q.arrival ? nextDate(q.arrival) : today}
          value={q[k]}
          onChange={(e) => {
            const value = e.target.value;
            update({
              [k]: value,
              ...(!i && value >= q.departure ? { departure: "" } : {}),
            });
            warn("");
          }}
        />
        {
          <Jalali
            {...{ calendar, chooseCalendar, en }}
            label={i ? t("خروج", "Departure") : t("ورود", "Arrival")}
            min={i && q.arrival ? nextDate(q.arrival) : today}
            value={q[k]}
            pick={(value) => {
              update({
                [k]: value,
                ...(!i && value >= q.departure ? { departure: "" } : {}),
              });
              warn("");
            }}
          />
        }
      </div>
    ));
  }
  function counters() {
    return ["adults", "children"].map((k, i) => (
      <div className="step" key={k}>
        <span>{i ? t("کودک", "Children") : t("بزرگسال", "Adults")}</span>
        <button
          type="button"
          aria-label={"-" + k}
          disabled={q[k] <= (i ? 0 : 1)}
          onClick={() => update({ [k]: q[k] - 1 })}
        >
          <Minus />
        </button>
        {num(q[k])}
        <button
          type="button"
          aria-label={"+" + k}
          disabled={q[k] >= 20}
          onClick={() => update({ [k]: q[k] + 1 })}
        >
          <Plus />
        </button>
      </div>
    ));
  }
  function detail(r) {
    choose(r);
    show(0);
    warn("");
    modal.current.showModal();
    modal.current.scrollTop = 0;
  }
  if (login) return null;
  const Arrow = en ? ArrowRight : ArrowLeft;
  const story = site?.show_about !== false && (
    <section id="house">
      <img
        src={site?.photos.about ? imageUrl(site.photos.about) : "/pool.jpg"}
        alt={t("حیاط مرکزی", "Courtyard")}
      />
      <div>
        <small>{t("اقامت در یزد", "STAY IN YAZD")}</small>
        <h2>{t("خانه‌ای دور حیاط", "Around the courtyard")}</h2>
        <p>
          {t(
            "از اتاق‌های دنج دونفره تا سوئیت‌های خانوادگی، خانه سرو را برای سفر خود انتخاب کنید. ساعت ورود ۱۴ و ساعت خروج ۱۲ به وقت تهران است.",
            "Choose a courtyard double or a spacious family suite. Check-in is at 14:00 and check-out at noon, Tehran time.",
          )}
        </p>
        <a href="#rooms">
          {t("مشاهده اتاق‌ها", "Explore rooms")} <Arrow />
        </a>
      </div>
    </section>
  );
  const custom = (place) =>
    site?.blocks
      ?.filter((b) => b.placement === place)
      .map((b) => <Content key={b.slug} block={b} en={en} />);
  return (
    <>
      <header>
        <a className="logo" href="#">
          {site?.photos.logo ? (
            <img
              width="42"
              height="42"
              alt=""
              src={imageUrl(site.photos.logo)}
            />
          ) : (
            <TreePine />
          )}
          {t("خانه سرو", "Sarv House")}
        </a>
        <nav>
          <a href="#rooms">{t("اتاق‌ها و سوئیت‌ها", "Rooms & suites")}</a>
          {site?.show_about !== false && (
            <a href="#house">{t("درباره هتل", "The hotel")}</a>
          )}
          <a
            href={session ? "/account" : "/login/guest"}
            onClick={(e) => {
              e.preventDefault();
              go(session ? "/account" : "/login/guest");
            }}
          >
            {t("رزروهای من", "My stays")}
          </a>
        </nav>
        <div className="tools">
          <button onClick={() => language(!en)}>
            <Globe2 />
            {en ? "فارسی" : "English"}
          </button>
          <a
            href={session ? "/account" : "/login/guest"}
            onClick={(e) => {
              e.preventDefault();
              go(session ? "/account" : "/login/guest");
            }}
          >
            <UserRound />
            {session
              ? t("حساب من", "Account")
              : t("ورود و ثبت‌نام", "My account")}
          </a>
        </div>
      </header>
      <div className={"mast" + (applied ? " compactHero" : "")}>
        <div className="intro">
          <span>
            <MapPin /> {t("یزد، ایران", "Yazd, Iran")}
          </span>
          <h1>{t("آرامش در دل حیاط", "Courtyard calm")}</h1>
          <p>
            {t(
              "اقامتی آرام در دل بافت تاریخی یزد",
              "A quiet stay in the heart of historic Yazd",
            )}
          </p>
        </div>
      </div>
      <div className="wrap">
        <form className="finder" onSubmit={apply}>
          {dates()}
          <div className="people">
            <button
              type="button"
              aria-expanded={panel === "guests"}
              onClick={() => open(panel === "guests" ? "" : "guests")}
            >
              <Users />
              <span>
                {t("مهمانان", "Guests")}
                <b>
                  {num(q.adults)} {t("بزرگسال", "adults")} · {num(q.children)}{" "}
                  {t("کودک", "children")}
                </b>
              </span>
              <ChevronDown />
            </button>
            {panel === "guests" && (
              <div className="popover">
                {counters()}
                <button type="button" onClick={() => open("")}>
                  {t("تأیید", "Done")}
                </button>
              </div>
            )}
          </div>
          <button className="go" disabled={busy}>
            <Search />
            {t("جستجوی اتاق", "Check availability")}
          </button>
        </form>
        {error && !modal.current?.open && <p role="alert">{error}</p>}
        {custom("before")}
        {site?.about_first && story}
        <section id="rooms" className={applied ? "resultsView" : ""}>
          <div className="heading">
            <div>
              <small>{t("انتخاب اقامتگاه", "YOUR STAY")}</small>
              <h2>{t("اتاق‌ها و سوئیت‌ها", "Rooms & suites")}</h2>
            </div>
            <div className="actions">
              <button
                aria-pressed={savedOnly}
                onClick={() => filterSaved(!savedOnly)}
              >
                <Heart />
                {t("علاقه‌مندی‌ها", "Saved")}
              </button>
              <button
                aria-expanded={panel === "filters"}
                onClick={() => open(panel === "filters" ? "" : "filters")}
              >
                <SlidersHorizontal />
                {t("فیلترها", "Filters")} {count ? num(count) : ""}
              </button>
              <label>
                <ArrowUpDown />
                <select
                  aria-label={t("مرتب‌سازی", "Sort")}
                  value={q.sort}
                  onChange={(e) => {
                    const sort = e.target.value;
                    update({ sort });
                    if (!invalid()) search({ ...q, sort }, false);
                  }}
                >
                  <option value="">{t("پیشنهادی", "Recommended")}</option>
                  <option value="price">
                    {t("ارزان‌ترین", "Lowest price")}
                  </option>
                  <option value="-price">
                    {t("گران‌ترین", "Highest price")}
                  </option>
                  <option value="capacity">
                    {t("بیشترین ظرفیت", "Largest capacity")}
                  </option>
                </select>
              </label>
            </div>
          </div>
          {(panel === "filters" || applied) && (
            <form
              className={
                "filters" + (panel !== "filters" ? " autoFilters" : "")
              }
              onSubmit={apply}
            >
              <fieldset>
                <legend>{t("نوع اتاق", "Room type")}</legend>
                {types.map((k) => (
                  <label key={k}>
                    <input
                      type="checkbox"
                      checked={q.types.includes(k)}
                      onChange={() => update({ types: toggle(q.types, k) })}
                    />
                    {categories[k]?.[+en] || k}
                  </label>
                ))}
              </fieldset>
              <fieldset>
                <legend>
                  {t("قیمت هر شب (تومان)", "Nightly rate (toman)")}
                </legend>
                {["price_min", "price_max"].map((k, i) => (
                  <input
                    key={k}
                    type="number"
                    min="0"
                    placeholder={
                      i ? t("حداکثر", "Maximum") : t("حداقل", "Minimum")
                    }
                    aria-label={
                      i ? t("حداکثر", "Maximum") : t("حداقل", "Minimum")
                    }
                    value={q[k]}
                    onChange={(e) => update({ [k]: e.target.value })}
                  />
                ))}
              </fieldset>
              <fieldset>
                <legend>{t("امکانات", "Amenities")}</legend>
                {amenities.map((a) => (
                  <label key={a.id}>
                    <input
                      type="checkbox"
                      checked={q.amenities.includes(a.id)}
                      onChange={() =>
                        update({ amenities: toggle(q.amenities, a.id) })
                      }
                    />
                    {amenity(a)}
                  </label>
                ))}
              </fieldset>
              <button>{t("اعمال فیلتر", "Apply filters")}</button>
              <button type="button" className="link" onClick={reset}>
                {t("پاک کردن", "Reset")}
              </button>
            </form>
          )}
          {applied && (
            <div className="summary">
              <span>
                {num(visible.length)} {t("اتاق مطابق جستجو", "matching rooms")}{" "}
                · {num(applied.adults + applied.children)}{" "}
                {t("مهمان", "guests")}
                {applied.arrival &&
                  " · " +
                    date(applied.arrival) +
                    " — " +
                    date(applied.departure)}
              </span>
              <button className="link" onClick={reset}>
                {t("پاک کردن جستجو", "Clear search")}
              </button>
            </div>
          )}
          {failedLoad ? (
            <button onClick={loadCatalog}>{t("تلاش دوباره", "Retry")}</button>
          ) : rows === null ? (
            <p>{t("دریافت اتاق‌ها…", "Loading rooms…")}</p>
          ) : !visible.length ? (
            <div className="empty">
              <h3>{t("اتاقی با این مشخصات پیدا نشد", "No matching rooms")}</h3>
              <button onClick={reset}>
                {t("نمایش همه اتاق‌ها", "Show all rooms")}
              </button>
            </div>
          ) : null}
          <div className="cards">
            {visible.map((r) => (
              <article key={r.id} className="roomCard">
                <div className="cover">
                  <button className="photo" onClick={() => detail(r)}>
                    <Photo room={r} title={title(r)} />
                  </button>
                  <button
                    className="heart"
                    aria-label={t("ذخیره", "Save") + " " + title(r)}
                    aria-pressed={favorites.includes(r.id)}
                    onClick={() => favorite(r.id)}
                  >
                    <Heart
                      fill={favorites.includes(r.id) ? "currentColor" : "none"}
                    />
                  </button>
                  <span>{categories[r.room_type]?.[+en]}</span>
                </div>
                <div className="body">
                  <h3>{title(r)}</h3>
                  <div className="facts">
                    <Users />
                    {num(r.capacity)} {t("نفر", "guests")}
                    <Maximize2 />
                    {num(r.size)} {t("متر مربع", "m²")}
                  </div>
                  <p>{r.amenities.map(amenity).join("  ·  ")}</p>
                  <div className="rate">
                    <span>
                      <b>
                        {r.price_per_night == null
                          ? "—"
                          : num(r.price_per_night)}
                      </b>{" "}
                      {t("تومان / شب", "toman / night")}
                    </span>
                    <button
                      onClick={() => detail(r)}
                      aria-label={t("جزئیات و رزرو", "Select")}
                    >
                      {t("جزئیات و رزرو", "Select")}
                      <Arrow />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
        {!site?.about_first && story}
        {custom("after")}
      </div>
      <dialog
        className="roomDetails"
        ref={modal}
        onClose={() => {
          choose(null);
          warn("");
        }}
        aria-label={t("جزئیات اتاق", "Room details")}
      >
        {room && (
          <>
            <button
              className="close"
              aria-label={t("بستن", "Close")}
              onClick={() => modal.current.close()}
            >
              <X />
            </button>
            <div className="gallery">
              <Photo
                key={slide}
                room={room}
                title={title(room)}
                index={slide}
              />
              {photos(room).length > 1 && (
                <button onClick={() => show((slide + 1) % photos(room).length)}>
                  {num(slide + 1)} / {num(photos(room).length)} <ChevronRight />
                </button>
              )}
            </div>
            <div className="inside">
              <h2>{title(room)}</h2>
              <p>
                {en
                  ? room.description_en ||
                    demo[room.demo_photo]?.[4] ||
                    room.description
                  : room.description}
              </p>
              <div className="facts">
                <BedDouble />
                {en
                  ? room.bed_type_en ||
                    demo[room.demo_photo]?.[2] ||
                    room.bed_type
                  : room.bed_type}
                <Users />
                {num(room.capacity)} {t("نفر", "guests")}
                <Maximize2 />
                {num(room.size)} m²
              </div>
              <p>
                {(en && (room.view_en || demo[room.demo_photo]?.[3])) ||
                  room.view}
              </p>
              <p>{room.amenities.map(amenity).join(" · ")}</p>
              <div className="dates">{dates(true)}</div>
              {counters()}
              {q.children > 0 && (
                <div className="ages">
                  <p>
                    {t(
                      "زیر ۶ سال رایگان، از ۶ تا ۱۷ سال برای هر کودک ۱۰٪ نرخ شبانه افزوده می‌شود.",
                      "Under 6 free. Ages 6–17 add 10% of the nightly rate per child.",
                    )}
                  </p>
                  {ages.map((age, i) => (
                    <label key={i}>
                      {t("سن کودک", "Child age")} {num(i + 1)}
                      <select
                        value={age}
                        onChange={(e) =>
                          update({
                            ages: ages.map((v, j) =>
                              j === i ? e.target.value : v,
                            ),
                          })
                        }
                      >
                        <option value="">—</option>
                        {Array.from({ length: 18 }, (_, j) => (
                          <option key={j} value={j}>
                            {num(j)}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              )}
              <p>
                {t(
                  "لغو رایگان تا ۲۴ ساعت پیش از ورود، ساعت ۱۴ به وقت تهران",
                  "Free cancellation until 24 hours before 14:00 Tehran check-in",
                )}
              </p>
              <h3>
                {num(nightly + childFee)} × {num(Math.max(0, nights))}{" "}
                {t("شب", "nights")} ={" "}
                {num((nightly + childFee) * Math.max(0, nights))}{" "}
                {t("تومان", "toman")}
              </h3>
              {error && <p role="alert">{error}</p>}
              {guests > room.capacity && (
                <p role="alert">{t("ظرفیت کافی نیست", "Too many guests")}</p>
              )}
              <button
                className="go"
                disabled={
                  busy ||
                  ages.includes("") ||
                  guests > room.capacity ||
                  room.price_per_night == null
                }
                onClick={async () => {
                  if (!session) {
                    resume.current = room;
                    modal.current.close();
                    go("/login/guest");
                    return;
                  }
                  if (invalid() || !nights) {
                    warn(
                      invalid() || t("تاریخ را انتخاب کنید", "Select dates"),
                    );
                    return;
                  }
                  try {
                    await book(room, q);
                    if (
                      applied?.arrival &&
                      q.arrival < applied.departure &&
                      q.departure > applied.arrival
                    )
                      results((items) =>
                        items.filter((item) => item.id !== room.id),
                      );
                    modal.current.close();
                    document.querySelector("#account").scrollIntoView();
                  } catch (e) {
                    warn(e.message);
                  }
                }}
              >
                {session
                  ? t("ثبت رزرو", "Confirm stay")
                  : t("ورود برای رزرو", "Sign in to reserve")}
              </button>
            </div>
          </>
        )}
      </dialog>
    </>
  );
}
