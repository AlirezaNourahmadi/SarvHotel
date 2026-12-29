"use client";
import Operations from "./operations";
import Management from "./management";
import { StayActions } from "./stay-actions";
import { useEffect, useRef, useState } from "react";

export default function Hotel() {
  const [en, language] = useState(false),
    [rooms, setRooms] = useState([]),
    [stays, setStays] = useState([]);
  const [search, setSearch] = useState({});
  const [profile, setProfile] = useState(null);
  const [session, signIn] = useState(null),
    [message, notice] = useState(""),
    [busy, working] = useState(false);
  const [selected, select] = useState(null),
    [register, join] = useState(false),
    [loaded, ready] = useState(false);
  const t = (fa, english) => (en ? english : fa);
  useEffect(() => {
    document.documentElement.dir = en ? "ltr" : "rtl";
    document.documentElement.lang = en ? "en" : "fa";
  }, [en]);
  const refreshInFlight = useRef(null);
  async function api(
    path,
    body,
    access = session?.access,
    method = body ? "POST" : "GET",
  ) {
    const send = (token) =>
      fetch("/api/v1/" + path, {
        method,
        headers: {
          ...(body instanceof FormData
            ? {}
            : { "Content-Type": "application/json" }),
          ...(token ? { Authorization: "Bearer " + token } : {}),
        },
        body:
          body instanceof FormData
            ? body
            : body
              ? JSON.stringify(body)
              : undefined,
        cache: "no-store",
      });
    let res = await send(access);
    if (
      res.status === 401 &&
      access &&
      session?.refresh &&
      !path.startsWith("token/")
    ) {
      if (!refreshInFlight.current) {
        refreshInFlight.current = fetch("/api/v1/token/refresh/", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refresh: session.refresh }),
        })
          .then(async (response) => {
            if (!response.ok) {
              signIn(null);
              setProfile(null);
              setStays([]);
              throw Error(t("دوباره وارد شوید", "Please sign in again"));
            }
            const next = await response.json();
            signIn(next);
            return next;
          })
          .finally(() => {
            refreshInFlight.current = null;
          });
      }
      res = await send((await refreshInFlight.current).access);
    }
    const data = await res.json();
    if (!res.ok) throw Error(Object.values(data).flat().join(" · "));
    return data;
  }
  async function run(action) {
    working(true);
    notice("");
    try {
      await action();
    } catch (error) {
      notice(error.message);
    } finally {
      working(false);
    }
  }
  useEffect(() => {
    run(async () => {
      setRooms(await api("rooms/"));
      ready(true);
    });
  }, []);
  async function auth(event) {
    event.preventDefault();
    const { username, password, email } = Object.fromEntries(
      new FormData(event.currentTarget),
    );
    await run(async () => {
      if (register)
        await api("register/", {
          username,
          password,
          ...(email ? { email } : {}),
        });
      const pair = await api("token/", { username, password });
      signIn(pair);
      setProfile(await api("me/", null, pair.access));
      setStays(await api("bookings/", null, pair.access));
    });
  }
  async function book(event) {
    event.preventDefault();
    const dates = Object.fromEntries(new FormData(event.currentTarget));
    await run(async () => {
      await api("bookings/", { room: selected, ...dates });
      setStays(await api("bookings/"));
      select(null);
      notice(t("رزرو ثبت شد", "Reservation confirmed"));
    });
  }
  async function change(stay, pay) {
    await run(async () => {
      await api(
        "bookings/" + stay.id + "/" + (pay ? "simulated-payment/" : "cancel/"),
        pay ? { request_id: crypto.randomUUID(), outcome: "paid" } : {},
      );
      setStays(await api("bookings/"));
      notice(
        pay
          ? t("پرداخت آزمایشی ثبت شد", "Simulated payment recorded")
          : t("رزرو لغو شد", "Reservation cancelled"),
      );
    });
  }
  return (
    <>
      <header>
        <strong>{t("خانه سرو", "Sarv House")}</strong>
        <nav>
          <a href="#rooms">{t("اتاق‌ها", "Rooms")}</a>
          <a href="#account">{t("حساب من", "My account")}</a>
          <button onClick={() => language(!en)}>
            {en ? "فارسی" : "English"}
          </button>
        </nav>
      </header>
      <main>
        <section className="hero">
          <img
            src="/courtyard.jpg"
            alt={t("حیاط هتل داد در یزد", "Courtyard of Dad Hotel in Yazd")}
          />
          <div>
            <h1>{t("خانه سرو", "Sarv House")}</h1>
            <a className="primary" href="#rooms">
              {t("انتخاب اتاق", "Explore rooms")}
            </a>
          </div>
        </section>
        <p role="status">{message}</p>
        <section id="rooms">
          <h2>{t("اتاق‌ها و سوئیت‌ها", "Rooms & suites")}</h2>
          {!loaded && !message && t("در حال بارگذاری…", "Loading…")}
          {loaded &&
            !rooms.length &&
            t("اتاقی ثبت نشده است", "No rooms listed yet.")}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const dates = new URLSearchParams(new FormData(e.currentTarget));
              run(async () => {
                setRooms(await api("rooms/?" + dates));
                setSearch(Object.fromEntries(dates));
                select(null);
              });
            }}
          >
            <label>
              {t("ورود برای جستجو", "Search arrival")}
              <input type="date" name="arrival" required />
            </label>
            <label>
              {t("خروج برای جستجو", "Search departure")}
              <input type="date" name="departure" required />
            </label>
            <button>{t("بررسی موجودی", "Check availability")}</button>
          </form>
          <div className="grid">
            {rooms.map((r) => (
              <article key={r.id}>
                {(r.images.length > 0 || r.demo_photo) && (
                  <img
                    className="roomPhoto"
                    src={
                      r.images.length
                        ? "/api/v1/photos/" + r.images[0].id + "/"
                        : r.demo_photo
                    }
                    alt={t("نمونه اتاق", "Illustrative guest room")}
                  />
                )}
                <h3>{r.title}</h3>
                <p>{r.description}</p>
                <details>
                  <summary>{t("جزئیات اتاق", "Room details")}</summary>
                  <p>
                    {t("ظرفیت", "Capacity")} · {r.capacity ?? "—"}
                  </p>
                  <p>
                    {r.bed_type} · {r.view}
                  </p>
                  <p>{r.amenities.map((a) => a.name).join(" · ")}</p>
                </details>
                <p>
                  {new Intl.NumberFormat(en ? "en" : "fa").format(
                    r.price_per_night,
                  )}{" "}
                  {t("تومان / شب", "toman per night")}
                </p>
                <button disabled={busy} onClick={() => select(r.id)}>
                  {t("انتخاب", "Select")}
                </button>
              </article>
            ))}
          </div>
        </section>
        {selected && (
          <section>
            <h2>{rooms.find((r) => r.id === selected)?.title}</h2>
            <form onSubmit={book}>
              <label>
                {t("ورود", "Arrival")}
                <input
                  type="date"
                  name="check_in"
                  defaultValue={search.arrival}
                  required
                />
              </label>
              <label>
                {t("خروج", "Departure")}
                <input
                  type="date"
                  name="check_out"
                  defaultValue={search.departure}
                  required
                />
              </label>
              <button disabled={!session || busy}>
                {t("ثبت رزرو", "Confirm stay")}
              </button>
            </form>
            {!session && (
              <a href="#account">
                {t("برای رزرو وارد شوید", "Sign in to reserve")}
              </a>
            )}
          </section>
        )}
        <section id="account">
          <h2>
            {session
              ? t("رزروهای من", "My stays")
              : register
                ? t("ثبت نام", "Register")
                : t("ورود", "Sign in")}
          </h2>
          {!session ? (
            <>
              <form onSubmit={auth}>
                {register && (
                  <label>
                    {t("ایمیل", "Email")}
                    <input type="email" name="email" autoComplete="email" />
                  </label>
                )}
                <label>
                  {t("نام کاربری", "Username")}
                  <input name="username" required autoComplete="username" />
                </label>
                <label>
                  {t("رمز عبور", "Password")}
                  <input
                    name="password"
                    type="password"
                    required
                    autoComplete={
                      register ? "new-password" : "current-password"
                    }
                  />
                </label>
                <button disabled={busy}>
                  {register ? t("ثبت نام", "Register") : t("ورود", "Sign in")}
                </button>
              </form>
              <a href="/reset">{t("فراموشی رمز", "Forgot password")}</a>{" "}
              <button className="link" onClick={() => join(!register)}>
                {register
                  ? t("ورود به حساب", "Sign in instead")
                  : t("ایجاد حساب", "Create account")}
              </button>
            </>
          ) : (
            <>
              {!stays.length && (
                <p>{t("هنوز رزروی ندارید", "No reservations yet.")}</p>
              )}
              {stays.map((s) => (
                <article key={s.id}>
                  <h3>{s.room_title || "#" + s.room}</h3>
                  <p>
                    {s.check_in} — {s.check_out}
                  </p>
                  <p>
                    {s.quoted_total_toman == null
                      ? t("قیمت نامشخص", "Quote unavailable")
                      : new Intl.NumberFormat(en ? "en" : "fa").format(
                          s.quoted_total_toman,
                        ) +
                        " " +
                        t("تومان", "toman")}
                  </p>
                  {s.simulated_state && (
                    <p>
                      {t("پرداخت آزمایشی", "Simulated payment")} ·{" "}
                      {
                        {
                          paid: t("پرداخت شده", "Paid"),
                          refunded: t("بازپرداخت شده", "Refunded"),
                          failed: t("ناموفق", "Failed"),
                          void: t("باطل", "Void"),
                          pending: t("در انتظار", "Pending"),
                        }[s.simulated_state]
                      }
                    </p>
                  )}
                  {s.cancelled_at ? (
                    t("لغو شده", "Cancelled")
                  ) : (
                    <>
                      <button
                        disabled={
                          busy ||
                          s.simulated_state === "paid" ||
                          s.quoted_total_toman == null
                        }
                        onClick={() => change(s, true)}
                      >
                        {t("پرداخت آزمایشی", "Simulate payment")}
                      </button>{" "}
                      <button
                        disabled={busy || !!s.arrived_at}
                        onClick={() => change(s, false)}
                      >
                        {t("لغو رزرو", "Cancel stay")}
                      </button>
                    </>
                  )}
                  <StayActions stay={s} api={api} run={run} t={t} />
                </article>
              ))}
              <button
                onClick={() =>
                  run(async () => {
                    try {
                      await api("token/logout/", { refresh: session.refresh });
                    } finally {
                      signIn(null);
                      setProfile(null);
                      setStays([]);
                    }
                  })
                }
              >
                {t("خروج", "Sign out")}
              </button>
            </>
          )}
        </section>
        {profile && (profile.is_staff || profile.is_supplier) && (
          <Operations api={api} run={run} t={t} profile={profile} />
        )}
        {profile?.is_staff && (
          <Management api={api} run={run} profile={profile} t={t} />
        )}
      </main>
      <footer>
        Sarv House ·{" "}
        <a href="https://commons.wikimedia.org/wiki/File:971117-DadHotel-Yazd-Pan02.jpg">
          Safa Daneshvar
        </a>{" "}
        ·{" "}
        <a href="https://creativecommons.org/licenses/by-sa/4.0/">
          CC BY-SA 4.0
        </a>{" "}
        ·{" "}
        <a href="https://commons.wikimedia.org/wiki/File:Persian_hotel_bedroom.jpg">
          Jan Honvehlmann
        </a>
      </footer>
    </>
  );
}
