"use client";
import { useState } from "react";
export function StayActions({ stay, api, run, t }) {
  const [submitted, setSubmitted] = useState(false);
  const review = Boolean(stay.departed_at);
  if (stay.cancelled_at) return null;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const values = Object.fromEntries(new FormData(e.currentTarget));
        run(async () => {
          await api(
            review ? "reviews/" : "stay-services/",
            review
              ? { ...values, room: stay.room }
              : { ...values, booking: stay.id },
          );
          setSubmitted(true);
        });
      }}
    >
      {submitted ? (
        <p role="status">{t("ثبت شد", "Submitted")}</p>
      ) : review ? (
        <>
          <label>
            {t("امتیاز", "Rating")}
            <input name="rating" type="number" min="0" max="10" required />
          </label>
          <label>
            {t("نظر شما", "Review")}
            <input name="comment" maxLength="1000" />
          </label>
          <button>{t("ثبت نظر", "Post review")}</button>
        </>
      ) : (
        <>
          <label>
            {t("درخواست خدمات", "Request service")}
            <select name="service_type">
              <option value="cleaning">{t("نظافت", "Cleaning")}</option>
              <option value="laundry">{t("خشکشویی", "Laundry")}</option>
              <option value="maintenance">{t("تعمیرات", "Maintenance")}</option>
            </select>
          </label>
          <label>
            {t("توضیحات", "Details")}
            <input name="description" />
          </label>
          <button>{t("ارسال درخواست", "Request service")}</button>
        </>
      )}
    </form>
  );
}
