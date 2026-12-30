import { Export } from "./register-tools";
import { useState, useRef, useEffect } from "react";
export default function Reception({ rows, t, en, children }) {
  const [filter, set] = useState(""),
    [page, show] = useState(0),
    [id, select] = useState();
  const modal = useRef(null);
  useEffect(() => {
    const target = Number(location.hash.replace("#booking-", ""));
    if (rows.some((r) => r.id === target) && !modal.current.open) {
      select(target);
      modal.current.showModal();
    }
  }, [rows.length]);
  const states = [
    t("رزرو شده", "Reserved"),
    t("مقیم", "In house"),
    t("خارج شده", "Departed"),
    t("لغو شده", "Cancelled"),
  ];
  const state = (r) =>
    r.cancelled_at ? 3 : r.departed_at ? 2 : r.arrived_at ? 1 : 0;
  const list = rows.filter((r) => !filter || state(r) === Number(filter));
  const number = (n) => n.toLocaleString(en ? "en" : "fa");
  const date = (v) =>
    new Date(v + "T12:00:00").toLocaleDateString(en ? "en" : "fa-IR", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  const last = Math.max(0, Math.ceil(list.length / 8) - 1),
    index = Math.min(page, last);
  const selected = rows.find((r) => r.id === id);
  return (
    <>
      <div className="totals">
        {states.map((label, i) => (
          <button
            key={i}
            aria-pressed={filter === String(i)}
            onClick={() => {
              show(0);
              set(filter === String(i) ? "" : String(i));
            }}
          >
            {label}
            <b>{number(rows.filter((r) => state(r) === i).length)}</b>
          </button>
        ))}
      </div>
      <Export rows={list} t={t} />
      <div className="ledger">
        <div className="line captions">
          {[
            t("نام مهمان", "Guest"),
            t("کد رزرو", "Booking"),
            t("اتاق", "Room"),
            t("ورود و خروج", "Stay"),
            t("وضعیت", "Status"),
            t("عملیات", "Actions"),
          ].map((x) => (
            <b key={x}>{x}</b>
          ))}
        </div>
        {list.slice(index * 8, index * 8 + 8).map((r) => (
          <article className="line" key={r.id}>
            <b title={r.guest_name}>
              <i>{r.guest_name?.[0] || "•"}</i>
              <bdi>{r.guest_name || r.guest}</bdi>
            </b>
            <span>#{number(r.id)}</span>
            <span>{r.room_title || r.room}</span>
            <span>
              {date(r.check_in)} – {date(r.check_out)}
            </span>
            <span className={"pill s" + state(r)}>●　{states[state(r)]}</span>
            <button
              onClick={() => {
                select(r.id);
                modal.current.showModal();
              }}
            >
              {t("جزئیات", "Details")} ‹
            </button>
          </article>
        ))}
        {!list.length && <p>{t("رزروی یافت نشد", "No bookings")}</p>}
        <div className="pager">
          <button disabled={!index} onClick={() => show(index - 1)}>
            {t("قبل", "Previous")}
          </button>{" "}
          {number(index + 1)} / {number(last + 1)}{" "}
          <button disabled={index >= last} onClick={() => show(index + 1)}>
            {t("بعد", "Next")}
          </button>
        </div>
      </div>
      <dialog ref={modal} className="drawer">
        <button onClick={() => modal.current.close()}>
          {t("بستن", "Close")} ×
        </button>
        <h2>{selected?.guest_name}</h2>
        {selected && children(selected)}
      </dialog>
    </>
  );
}
