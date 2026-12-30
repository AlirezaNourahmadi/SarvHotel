import { useEffect, useState } from "react";

export function Profile({ api, run, t, busy }) {
  const [person, set] = useState(null),
    [saved, mark] = useState(false);
  useEffect(() => {
    run(async () => set(await api("me/profile/")));
  }, []);
  if (!person) return null;
  return (
    <form
      className="personal"
      onChange={() => mark(false)}
      onSubmit={(e) => {
        e.preventDefault();
        const values = Object.fromEntries(new FormData(e.currentTarget));
        run(async () => {
          set(await api("me/profile/", values, undefined, "PATCH"));
          mark(true);
        });
      }}
    >
      {Object.entries({
        first_name: t("نام", "First name"),
        last_name: t("نام خانوادگی", "Last name"),
        phone_number: t("تلفن همراه", "Phone"),
        address: t("نشانی", "Address"),
      }).map(([name, label]) => (
        <label key={name}>
          {label}
          <input
            name={name}
            defaultValue={person[name] || ""}
            type={name === "phone_number" ? "tel" : "text"}
            maxLength={
              name === "address" ? 350 : name === "phone_number" ? 15 : 150
            }
          />
        </label>
      ))}
      <button disabled={busy}>{t("ذخیره تغییرات", "Save changes")}</button>
      {saved && <b>{t("ذخیره شد", "Saved")}</b>}
    </form>
  );
}

export function Requests({ api, run, t }) {
  const [rows, set] = useState([]);
  useEffect(() => {
    run(async () => set(await api("stay-services/")));
  }, []);
  return (
    <div>
      {!rows.length && (
        <p>
          {t(
            "برای ثبت درخواست، رزرو خود را باز کنید",
            "Open your stay to request a service",
          )}
        </p>
      )}
      {rows.map((r) => (
        <article key={r.id}>
          <h3>
            #{r.booking} ·{" "}
            {t(
              { cleaning: "نظافت", maintenance: "تعمیرات", laundry: "خشکشویی" }[
                r.service_type
              ] || r.service_type,
              r.service_type,
            )}
          </h3>
          <p>{r.description}</p>
          <span className="pill">
            {r.done ? t("انجام شد", "Completed") : t("در انتظار", "Pending")}
          </span>
        </article>
      ))}
    </div>
  );
}

export function Payment({ stay, t, en, busy, change, go, message }) {
  const payable =
    stay &&
    !stay.cancelled_at &&
    stay.simulated_state !== "paid" &&
    stay.quoted_total_toman != null;
  return (
    <main className="checkout">
      <section>
        <div className="cap">
          {t("خانه سرو  /  پرداخت اقامت", "Sarv House  /  Checkout")}
          <h1>{stay?.room_title || t("پرداخت اقامت", "Stay payment")}</h1>
        </div>
        {stay && (
          <>
            <h3>
              {t("رزرو", "Reservation")} #{stay.id}
            </h3>
            <p dir="ltr">
              {stay.check_in} → {stay.check_out}
            </p>
            <p>
              {t("مهمانان", "Guests")} · {stay.adults + stay.children}
            </p>
            <h2>
              {stay.quoted_total_toman == null
                ? "—"
                : Number(stay.quoted_total_toman).toLocaleString(
                    en ? "en" : "fa",
                  )}{" "}
              {t("تومان", "toman")}
            </h2>
          </>
        )}
        <p>
          {t(
            "پرداخت آزمایشی است و وجهی برداشت نمی‌شود.",
            "Simulation only. No money will be charged.",
          )}
        </p>
        {payable ? (
          <button disabled={busy} onClick={() => change(stay, true)}>
            {t("تأیید پرداخت آزمایشی", "Confirm simulated payment")}
          </button>
        ) : (
          <p>{t("این رزرو قابل پرداخت نیست", "Payment unavailable")}</p>
        )}
        <button className="link" onClick={() => go("/account")}>
          {t("بازگشت به حساب", "Back to account")}
        </button>
        <p role="status">{message}</p>
      </section>
    </main>
  );
}
