import { Download } from "lucide-react";
export function Export({ rows, t }) {
  function download() {
    const keys = [
      ...new Set(
        rows.flatMap((r) =>
          Object.keys(r).filter(
            (key) => typeof r[key] !== "object" && !/token|password/i.test(key),
          ),
        ),
      ),
    ];
    const cell = (value) => {
      let text = String(value ?? "");
      if (/^\s*[=+@-]/.test(text)) text = "'" + text;
      return '"' + text.replaceAll('"', '""') + '"';
    };
    const csv = [keys, ...rows.map((row) => keys.map((key) => row[key]))]
      .map((row) => row.map(cell).join(","))
      .join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }),
    );
    a.download = "sarv-" + location.pathname.split("/").pop() + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return (
    <button
      type="button"
      className="exportRows"
      disabled={!rows.length}
      onClick={download}
    >
      <Download size={17} />
      {t("خروجی", "Export")} CSV
    </button>
  );
}
export function Summary({ labels, state, rows, t, active, select }) {
  return (
    <div className="totals">
      {[["", t("همه رکوردها", "Total")], ...Object.entries(labels)].map(
        ([key, title]) => (
          <button
            key={key}
            aria-pressed={active === key}
            onClick={() => select(active === key ? "" : key)}
          >
            {title}
            <b>
              {(key
                ? rows.filter((r) => state(r) === key)
                : rows
              ).length.toLocaleString(t("fa", "en"))}
            </b>
          </button>
        ),
      )}
    </div>
  );
}
