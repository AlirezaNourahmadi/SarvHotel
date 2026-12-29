"use client";
import { Explore } from "./explore";
import Operations from "./operations";
import Management from "./management";
import { StayActions } from "./stay-actions";
import { useEffect, useRef, useState } from "react";

export default function Hotel() {
  const [en, language] = useState(false),
    [stays, setStays] = useState([]);
  const [profile, setProfile] = useState(null);
  const [session, signIn] = useState(null),
    [message, notice] = useState(""),
    [busy, working] = useState(false);
  const [register, join] = useState(false);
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
      const [account, bookings] = await Promise.all([
        api("me/", null, pair.access),
        api("bookings/", null, pair.access),
      ]);
      setProfile(account);
      setStays(bookings);
      signIn(pair);
    });
  }
  async function book(room, q) {
    working(true);
    notice("");
    try {
      const stay = await api("bookings/", {
        room: room.id,
        check_in: q.arrival,
        check_out: q.departure,
        adults: q.adults,
        children: q.children,
        expected_rate: room.price_per_night,
      });
      setStays((prev) => [stay, ...prev]);
      notice(t("رزرو ثبت شد", "Reservation confirmed"));
    } finally {
      working(false);
    }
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
      <Explore
        {...{
          api,
          run,
          busy,
          session,
          t,
          en,
          language,
          book,
        }}
      />
      <main>
        <p role="status">{message}</p>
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
                    {t("شماره رزرو", "Booking")} #{s.id} · {s.adults}{" "}
                    {t("بزرگسال", "adults")} · {s.children}{" "}
                    {t("کودک", "children")}
                  </p>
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
        خانه سرو · Sarv House{" "}
        <a href="/credits.txt">{t("منابع تصاویر", "Photo credits")}</a>
      </footer>
    </>
  );
}
