"use client";
import { useSite } from "../site";
import { useState, useEffect } from "react";
export default function Reset() {
  useSite();
  const [query,setQuery]=useState(new URLSearchParams());useEffect(()=>setQuery(new URLSearchParams(location.search)),[]);
  const [confirming, change] = useState(false);
  useEffect(
    () => change(new URLSearchParams(location.search).has("token")),
    [],
  );
  const [status, message] = useState("");
  async function submit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget)),
      query = new URLSearchParams(location.search);
    const confirm = query.has("token");
    const body = confirm
      ? {
          uid: query.get("uid"),
          token: query.get("token"),
          password: values.password,
        }
      : { email: values.email };
    try {
      const res = await fetch(
        "/api/v1/password/" + (confirm ? "confirm/" : "reset/"),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      message(
        res.ok
          ? confirm
            ? "رمز تغییر کرد · Password updated"
            : "درخواست ثبت شد · Request received"
          : "درخواست نامعتبر · Invalid request",
      );
    } catch {
      message("Connection failed · اتصال برقرار نشد");
    }
  }
  return (
    <main className="portal auth">
      <div className="portalTop">
        <a href="/">خانه سرو</a>
        <a href={["site","manager","staff","cleaner","supervisor","provider","receptionist","supplier"].includes(query.get("portal"))?"/login/"+query.get("portal"):"/login/guest"}>بازگشت به ورود</a>
      </div>
      <section id="account">
        <h2>{confirming ? "انتخاب رمز جدید" : "بازیابی رمز"}</h2>
        <form onSubmit={submit}>
          {confirming ? (
            <label>
              رمز جدید
              <input
                required
                name="password"
                type="password"
                autoComplete="new-password"
              />
            </label>
          ) : (
            <label>
              ایمیل حساب
              <input name="email" type="email" autoComplete="email" required />
            </label>
          )}
          <button>{confirming ? "ثبت رمز جدید" : "ارسال پیوند بازیابی"}</button>
        </form>
        <p role="status">{status}</p>
      </section>
    </main>
  );
}
