import { useRef, useState } from "react";
const day = 86400000;
const number = new Intl.DateTimeFormat("en-US-u-ca-persian", {
  day: "numeric",
  timeZone: "UTC",
});
const title = new Intl.DateTimeFormat("fa-IR", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const monthStart = (ms) => ms - (Number(number.format(ms)) - 1) * day;
export function Jalali({ min, value, pick, label }) {
  const ref = useRef(null);
  const [start, move] = useState(null);
  const end = start == null ? null : monthStart(start + 32 * day);
  return (
    <>
      <button
        className="shamsi"
        type="button"
        aria-label={"تقویم شمسی " + label}
        onClick={(e) => {
          e.preventDefault();
          move(monthStart(Date.parse(value && value >= min ? value : min)));
          ref.current.showModal();
        }}
      >
        شمسی
      </button>
      <dialog
        className="jalali"
        ref={ref}
        dir="rtl"
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
      >
        {start != null && (
          <>
            <div className="portalTop">
              <button
                type="button"
                disabled={iso(start) <= min}
                onClick={() => move(monthStart(start - day))}
              >
                قبل
              </button>
              <strong>{title.format(start)}</strong>
              <button type="button" onClick={() => move(end)}>
                بعد
              </button>
            </div>
            <div className="month">
              {["ش", "ی", "د", "س", "چ", "پ", "ج"].map((d) => (
                <span key={d}>{d}</span>
              ))}
              {Array.from({ length: (end - start) / day }, (_, i) => {
                const date = iso(start + i * day);
                return (
                  <button
                    key={date}
                    type="button"
                    style={
                      !i
                        ? {
                            gridColumnStart:
                              ((new Date(start).getUTCDay() + 1) % 7) + 1,
                          }
                        : undefined
                    }
                    disabled={date < min}
                    aria-pressed={date === value}
                    onClick={() => {
                      pick(date);
                      ref.current.close();
                    }}
                  >
                    {(i + 1).toLocaleString("fa")}
                  </button>
                );
              })}
            </div>
            <button type="button" onClick={() => ref.current.close()}>
              بستن تقویم
            </button>
          </>
        )}
      </dialog>
    </>
  );
}
