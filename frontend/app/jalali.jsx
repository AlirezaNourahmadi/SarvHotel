import { useRef, useState } from "react";
const day = 86400000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const monthStart = (ms, calendar) =>
  ms -
  (Number(
    new Intl.DateTimeFormat("en-US", {
      calendar,
      day: "numeric",
      timeZone: "UTC",
    }).format(ms),
  ) -
    1) *
    day;
export function Jalali({
  min,
  value,
  pick,
  label,
  calendar,
  chooseCalendar,
  en,
}) {
  const title = new Intl.DateTimeFormat(en ? "en-GB" : "fa-IR", {
    calendar,
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const shamsi = calendar === "persian";
  const ref = useRef(null);
  const [anchor, move] = useState(null);
  const start = anchor == null ? null : monthStart(anchor, calendar);
  const end = start == null ? null : monthStart(start + 32 * day, calendar);
  return (
    <>
      <button
        className="shamsi"
        type="button"
        aria-label={
          (en
            ? shamsi
              ? "Persian calendar "
              : "Gregorian calendar "
            : shamsi
              ? "تقویم شمسی "
              : "تقویم میلادی ") + label
        }
        onClick={(e) => {
          e.preventDefault();
          move(Date.parse(value && value >= min ? value : min));
          ref.current.showModal();
        }}
      >
        <span aria-hidden="true" />
      </button>
      <dialog
        className="jalali"
        ref={ref}
        dir={en ? "ltr" : "rtl"}
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
      >
        {start != null && (
          <>
            <div className="calendarMode">
              {[
                ["persian", en ? "Persian" : "شمسی"],
                ["gregory", en ? "Gregorian" : "میلادی"],
              ].map(([key, text]) => (
                <button
                  type="button"
                  key={key}
                  aria-pressed={key === calendar}
                  onClick={() => chooseCalendar(key)}
                >
                  {text}
                </button>
              ))}
            </div>
            <div className="portalTop">
              <button
                type="button"
                disabled={iso(start) <= min}
                onClick={() => move(start - day)}
              >
                {en ? "Previous" : "قبل"}
              </button>
              <strong>{title.format(start)}</strong>
              <button type="button" onClick={() => move(end)}>
                {en ? "Next" : "بعد"}
              </button>
            </div>
            <div className="month">
              {(en
                ? ["Sa", "Su", "Mo", "Tu", "We", "Th", "Fr"]
                : ["ش", "ی", "د", "س", "چ", "پ", "ج"]
              ).map((d) => (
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
                    {(i + 1).toLocaleString(en ? "en" : "fa")}
                  </button>
                );
              })}
            </div>
            <button type="button" onClick={() => ref.current.close()}>
              {en ? "Close calendar" : "بستن تقویم"}
            </button>
          </>
        )}
      </dialog>
    </>
  );
}
