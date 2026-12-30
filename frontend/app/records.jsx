import { Export } from "./register-tools";
import { useState } from "react";
import { Search } from "lucide-react";

export default function Records({
  t,
  rows,
  columns,
  children,
  state,
  labels = {},
}) {
  const [query, search] = useState(""),
    [status, filter] = useState("");
  const states = state ? [...new Set(rows.map(state))] : [];
  const visible = rows.filter(
    (row) =>
      (!status || state(row) === status) &&
      Object.values(row).some(
        (v) =>
          typeof v !== "object" &&
          String(v).toLowerCase().includes(query.trim().toLowerCase()),
      ),
  );
  return (
    <div className="records">
      <div className="recordTools">
        <Export rows={visible} t={t} />
        <Search size={18} />
        <input
          aria-label={t("جست‌وجو در رکوردها", "Search entries")}
          placeholder={t("جست‌وجو در رکوردها", "Search entries")}
          type="search"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        {state && (
          <select
            aria-label={t("فیلتر وضعیت", "Status filter")}
            value={status}
            onChange={(e) => filter(e.target.value)}
          >
            <option value="">{t("همه وضعیت‌ها", "All states")}</option>
            {[...new Set([...states, ...(status ? [status] : [])])].map((s) => (
              <option key={s} value={s}>
                {labels[s] || s}
              </option>
            ))}
          </select>
        )}
        <span>
          {visible.length} {t("مورد", "entries")}
        </span>
      </div>
      {columns && (
        <div className="recordHead">
          {columns.map((c) => (
            <b key={c}>{c}</b>
          ))}
        </div>
      )}
      {!visible.length && (
        <p>{t("رکوردی با این مشخصات پیدا نشد", "No matching entries")}</p>
      )}
      {visible.map(children)}
    </div>
  );
}
