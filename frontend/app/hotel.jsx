"use client";
import { Payment, Profile, Requests } from "./journey";
import { useSite } from "./site";
import { Explore } from "./explore";
import { usePathname, useRouter } from "next/navigation";
import { Finance } from "./finance";
import Desk, { roles, roleOf, landing } from "./desk";
import { StayActions } from "./stay-actions";
import { useEffect, useRef, useState } from "react";

async function sessionRequest(action, values = {}) {
  const id =
    action === "login"
      ? crypto.randomUUID()
      : sessionStorage.getItem("sarv-tab");
  if (!id) throw Error("Session expired");
  if (action === "logout") sessionStorage.removeItem("sarv-tab");
  const res = await fetch("/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, action, ...values }),
  });
  const data = await res.json();
  if (!res.ok) {
    if (res.status === 401) sessionStorage.removeItem("sarv-tab");
    throw Error(data.detail);
  }
  if (action === "login") sessionStorage.setItem("sarv-tab", id);
  return data;
}
export default function Hotel() {
  const [ready, setReady] = useState(false),
    started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    async function restore() {
      if(window.self!==window.top || !sessionStorage.getItem("sarv-tab"))return;
      const pair = await sessionRequest("refresh");
      const user = await api("me/", null, pair.access);
      if (roleOf(user) === "guest")
        setStays(await api("bookings/", null, pair.access));
      setProfile(user);
      signIn(pair);
    }
    restore()
      .catch(() => notice("ورود مجدد لازم است · Please sign in again"))
      .finally(() => setReady(true));
  }, []);

  const [reveal,toggle]=useState(false); const [en, language] = useState(false),
    [stays, setStays] = useState([]);
  const [profile, setProfile] = useState(null);
  const [session, signIn] = useState(null),
    [message, notice] = useState(""),
    [busy, working] = useState(false);
  const path = usePathname(),
    router = useRouter(),
    register = path === "/register",
    login = path.startsWith("/login") || register,
    role = register ? "guest" : path.split("/")[2],
    desk = path.startsWith("/dashboard");
  useEffect(()=>toggle(false),[path]);
  const account = path === "/account",
    payment = path.startsWith("/payment/");
  const [tab, choose] = useState("stays");
  function go(url) {
    if (url === "/account") choose("stays");
    notice("");
    router.push(url);
  }
  useEffect(() => {
    if (!ready) return;
    if (
      profile &&
      roleOf(profile) !== "guest" &&
      (path === "/" || account || payment)
    )
      router.replace(landing(roleOf(profile)));
    if ((payment || account) && !profile) router.replace("/login/guest");
    if (desk && !profile) router.replace(exitPath.current);
    if (desk && profile && roleOf(profile) === "guest") router.replace("/");
    if (login && profile)
      router.replace(
        role === "site" && profile.is_site_admin
          ? "/dashboard/site"
          : landing(roleOf(profile)),
      );
  }, [path, profile, ready]);
  const exitPath = useRef("/login");
  async function logout() {
    await run(async () => {
      try {
        await sessionRequest("logout");
      } finally {
        exitPath.current = "/login/" + roleOf(profile);
        router.replace(exitPath.current);
        signIn(null);
        setProfile(null);
        setStays([]);
      }
    });
  }
  const [site, apply] = useSite();
  const t = (fa, english) => {
    const text = en ? english : fa;
    return desk ? text : site?.labels?.[(en ? "en:" : "fa:") + text] || text;
  };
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
      session?.access &&
      !path.startsWith("token/")
    ) {
      if (!refreshInFlight.current) {
        refreshInFlight.current = sessionRequest("refresh")
          .then((next) => {
            signIn(next);
            return next;
          })
          .catch(() => {
            signIn(null);
            setProfile(null);
            setStays([]);
            throw Error(t("دوباره وارد شوید", "Please sign in again"));
          })
          .finally(() => {
            refreshInFlight.current = null;
          });
      }
      res = await send((await refreshInFlight.current).access);
    }
    if (res.status === 204) return null;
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
      const pair = await sessionRequest("login", { username, password, portal:role }).catch(error=>{throw Error(error.message==="Wrong portal"?t("این حساب به این بخش دسترسی ندارد.","Wrong portal"):t("ورود انجام نشد. نام کاربری و رمز عبور را بررسی کنید.","Sign-in failed. Check your username and password."))});
      const account = await api("me/", null, pair.access);
      if (role === "site" ? !account.is_site_admin : roleOf(account) !== role) {
        await sessionRequest("logout");
        throw Error(
          t(
            "این حساب برای این بخش نیست. از فهرست، نقش خود را انتخاب کنید.",
            "Wrong portal. Choose your role from the login directory.",
          ),
        );
      }
      const bookings =
        role === "guest" ? await api("bookings/", null, pair.access) : [];
      exitPath.current = "/login";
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
        child_ages: (q.ages || []).slice(0, q.children).map(Number),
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
      if (pay) {
        choose("stays");
        router.replace("/account");
      }
      notice(
        pay
          ? t("پرداخت آزمایشی ثبت شد", "Simulated payment recorded")
          : t("رزرو لغو شد", "Reservation cancelled"),
      );
    });
  }
  if ((account || payment) && (!ready || !profile)) return null;
  if (payment && roleOf(profile) === "guest")
    return (
      <Payment
        stay={stays.find((s) => s.id === Number(path.split("/")[2]))}
        {...{ t, en, busy, change, go, message }}
      />
    );
  if (!ready && desk) return null;
  if (desk || (profile && roleOf(profile) !== "guest"))
    return profile && roleOf(profile) !== "guest" ? (
      <Desk
        {...{
          path,
          site,
          apply,
          profile,
          t,
          en,
          language,
          api,
          run,
          busy,
          message,
          go,
          logout,
        }}
      />
    ) : (
      <main>
        <button onClick={() => go("/")}>{t("خانه", "Home")}</button>
      </main>
    );
  return (
    <>
      <div hidden={login || account}>
        <Explore
          site={site}
          login={login || account}
          go={go}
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
      </div>
      <main
        className={
          login
            ? "portal auth " + (path === "/login" ? "directory" : role)
            : account
              ? "journey"
              : ""
        }
      >
        {login && (
          <div className="portalTop">
            <button onClick={() => go("/")}>
              {t("خانه سرو", "Sarv House")}
            </button>
            <button onClick={() => language(!en)}>
              {t("English", "فارسی")}
            </button>
          </div>
        )}
        <p role="status">{message}</p>
        {path === "/login" ? (
          <section>
            <h2>{t("ورود کارکنان و تأمین‌کنندگان", "Staff and supplier access")}</h2>
            <div className="portals">
              {Object.entries(roles).filter(([k])=>k!=="guest").map(([k, v]) => (
                <button key={k} onClick={() => go("/login/" + k)}>
                  {t(...v)}
                </button>
              ))}
            </div>
          </section>
        ) : (
          (login || session) && (
            <section key={role} id="account">
              {account && (
                <>
                  <div className="cap">
                    <div className="portalTop">
                      <b>
                        {t("خانه سرو / سفر من", "Sarv House / My trips")} ·{" "}
                        {profile.display_name || profile.username}
                      </b>
                      <button onClick={() => language(!en)}>
                        {en ? "فارسی" : "English"}
                      </button>
                    </div>
                    <h1>{t("حساب کاربری", "My account")}</h1>
                    <button onClick={() => go("/#rooms")}>
                      {t("رزرو جدید", "New booking")}
                    </button>
                  </div>
                  <div className="switcher">
                    {[
                      ["stays", "رزروها", "Reservations"],
                      ["profile", "مشخصات فردی", "Profile"],
                      ["requests", "درخواست‌ها", "Requests"],
                      ["finance", "صورت‌حساب", "Charges"],
                    ].map(([key, fa, eng]) => (
                      <button
                        key={key}
                        aria-pressed={tab === key}
                        onClick={() => choose(key)}
                      >
                        {t(fa, eng)}
                      </button>
                    ))}
                  </div>
                </>
              )}
              {login && role!=="guest" && (
                <button className="link" onClick={() => go("/login")}>
                  {t("تغییر بخش", "Change portal")}
                </button>
              )}
              {session && !account && (
                <button onClick={() => go("/account")}>
                  {t("ورود به پنل شخصی", "Open guest panel")}
                </button>
              )}
              {account && tab === "profile" ? (
                <Profile {...{ api, run, t, busy }} />
              ) : account && tab === "requests" ? (
                <Requests {...{ api, run, t }} />
              ) : account && tab === "finance" ? (
                <Finance {...{ api, run, t, profile, en, busy }} />
              ) : (
                <>
                  <h2>
                    {session
                      ? t("رزروهای من", "My stays")
                      : register
                        ? t("ثبت نام", "Register")
                        : t("ورود", "Sign in") +
                          " · " +
                          t(...(roles[role] || roles.guest))}
                  </h2>
                  {!session ? (
                    <>
                      <p>
                        {t(
                          "برای ادامه، اطلاعات حساب خود را وارد کنید.",
                          "Enter your account details to continue.",
                        )}
                      </p>
                      <form onSubmit={auth}>
                        {register && (
                          <label>
                            {t("ایمیل", "Email")}
                            <input
                              type="email"
                              name="email"
                              autoComplete="email"
                            />
                          </label>
                        )}
                        <label>
                          {t("نام کاربری", "Username")}
                          <input
                            name="username"
                            required
                            autoComplete="username"
                          />
                        </label>
                        <label>
                          {t("رمز عبور", "Password")}
                          <input
                            name="password"
                            type={reveal?"text":"password"}
                            required
                            autoComplete={
                              register ? "new-password" : "current-password"
                            }
                          />
                        </label>
                        <button className="link" type="button" aria-pressed={reveal} onClick={()=>toggle(!reveal)}>{reveal?t("پنهان کردن رمز","Hide password"):t("نمایش رمز","Show password")}</button><button disabled={busy}>
                          {register
                            ? t("ثبت نام", "Register")
                            : t("ورود", "Sign in")}
                        </button>
                      </form>
                      <a href={role==="guest"?"/reset":"/reset?portal="+role}>{t("فراموشی رمز", "Forgot password")}</a>{" "}
                      {role === "guest" && (
                        <button
                          className="link"
                          onClick={() =>
                            go(register ? "/login/guest" : "/register")
                          }
                        >
                          {register
                            ? t("ورود به حساب", "Sign in instead")
                            : t("ایجاد حساب", "Create account")}
                        </button>
                      )}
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
                                onClick={() => go("/payment/" + s.id)}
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
                      {!account && (
                        <Finance {...{ api, run, t, profile, en, busy }} />
                      )}
                      <button onClick={logout}>{t("خروج", "Sign out")}</button>
                    </>
                  )}
                </>
              )}
            </section>
          )
        )}
      </main>
      <footer>
        {site?.contact && <span>{site.contact}</span>}
        {site?.blocks
          ?.filter((b) => b.placement === "page")
          .map((b) => (
            <a key={b.slug} href={"/pages/" + b.slug}>
              {(en && b.title_en) || b.title}
            </a>
          ))}

        {t("خانه سرو", "Sarv House")}{" "}
        <a href="/credits.txt">{t("منابع تصاویر", "Photo credits")}</a>
      </footer>
    </>
  );
}
