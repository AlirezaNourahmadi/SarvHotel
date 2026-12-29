"use client";
import { useState } from "react";
export default function Reset() {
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
    <main>
      <a href="/">Sarv House · خانه سرو</a>
      <h1>بازیابی رمز</h1>
      <form onSubmit={submit}>
        <label>
          Email · ایمیل
          <input name="email" type="email" />
        </label>
        <label>
          New password · رمز جدید
          <input name="password" type="password" autoComplete="new-password" />
        </label>
        <button>ارسال · Submit</button>
      </form>
      <p role="status">{status}</p>
    </main>
  );
}
