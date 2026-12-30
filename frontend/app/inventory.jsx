import { can } from "./team";
import { useEffect, useState } from "react";
import { categories } from "./explore";

export default function Inventory({ profile, api, run, t, busy }) {
  const [rooms, setRooms] = useState([]),
    [items, setItems] = useState([]),
    [stock, setStock] = useState([]),
    [id, pick] = useState("");
  async function load() {
    const [r, i, s] = await Promise.all(
      ["rooms", "class-items", "stock"].map((k) =>
        api("management/" + k + "/"),
      ),
    );
    setRooms(r);
    setItems(i);
    setStock(s);
  }
  useEffect(() => {
    run(load);
  }, []);
  const room = rooms.find((r) => r.id === Number(id)) || rooms[0];
  if (!room) return <p>{t("اتاقی موجود نیست", "No rooms")}</p>;
  const required = items.filter((i) => i.room_type === room.room_type);
  const actual = stock.filter((i) => i.room === room.id);
  const names = [...new Set([...required, ...actual].map((i) => i.item))];
  function save(e, template) {
    e.preventDefault();
    const form = e.currentTarget,
      data = Object.fromEntries(new FormData(form));
    data.item = data.item.trim();
    const old = (template ? required : actual).find(
      (i) => i.item === data.item,
    );
    const url =
      "management/" +
      (template ? "class-items/" : "stock/") +
      (old ? old.id + "/" : "");
    run(async () => {
      await api(
        url,
        {
          ...data,
          ...(template ? { room_type: room.room_type } : { room: room.id }),
        },
        undefined,
        old ? "PUT" : "POST",
      );
      await load();
      if (!form.dataset.edit) form.reset();
    });
  }
  const count = (name, label, value, min = 0) => (
    <label>
      {label}
      <input
        type="number"
        min={min}
        max="32767"
        name={name}
        defaultValue={value}
        required
      />
    </label>
  );
  const item = (name) => (
    <label>
      {t("قلم", "Item")}
      <input
        name="item"
        required
        maxLength={100}
        readOnly={!!name}
        defaultValue={name}
      />
    </label>
  );
  return (
    <section className="stock">
      <label>
        {t("انتخاب اتاق", "Choose room")}
        <select value={room.id} onChange={(e) => pick(e.target.value)}>
          {rooms.map((r) => (
            <option key={r.id} value={r.id}>
              #{r.id} · {r.title}
            </option>
          ))}
        </select>
      </label>
      <div key={room.id}>
        <h2>
          {t("الگوی کلاس", "Class template")} ·{" "}
          {t(...categories[room.room_type])}
        </h2>
        {(can(profile, "class-items.c") || can(profile, "class-items.u")) && (
          <form onSubmit={(e) => save(e, true)}>
            {item("")}
            {count("required", t("تعداد استاندارد", "Required"), 1, 1)}
            <button className="addAction" disabled={busy}>
              {t("ثبت یا اصلاح الگو", "Save requirement")}
            </button>
          </form>
        )}
        <h2>{t("بازبینی اموال", "Inspect assets")}</h2>
        {!names.length && <p>{t("هنوز قلمی ثبت نشده", "No items yet")}</p>}
        {[...names, ""].map((name) => {
          const target = required.find((i) => i.item === name),
            row = actual.find((i) => i.item === name);
          const shortage = Math.max(
            0,
            (target?.required || 0) - (row?.usable || 0),
          );
          return (
            <article key={name + (row?.inspected_at || "")}>
              {name ? (
                <>
                  <h3>
                    {name} · {t("استاندارد", "Required")}{" "}
                    {target?.required || 0}
                  </h3>
                  <span
                    className={"pill " + (!row ? "" : shortage ? "s3" : "s1")}
                  >
                    {!row
                      ? t("بررسی نشده", "Unchecked")
                      : shortage
                        ? t("کسری ", "Short ") + shortage
                        : t("کامل", "Complete")}
                  </span>
                  {row && (
                    <time>　{new Date(row.inspected_at).toLocaleString()}</time>
                  )}
                  {target && can(profile, "class-items.d") && (
                    <button
                      disabled={busy}
                      onClick={() => {
                        if (
                          confirm(
                            t(
                              "از الگوی تمام اتاق‌های کلاس حذف شود؟",
                              "Remove requirement for entire class?",
                            ),
                          )
                        )
                          run(async () => {
                            await api(
                              "management/class-items/" + target.id + "/",
                              null,
                              undefined,
                              "DELETE",
                            );
                            await load();
                          });
                      }}
                    >
                      {t("حذف از الگو", "Remove requirement")}
                    </button>
                  )}
                </>
              ) : (
                <h3>{t("قلم اضافه", "Extra item")}</h3>
              )}
              <form data-edit={name} onSubmit={(e) => save(e, false)}>
                {item(name)}
                {count("usable", t("سالم", "Usable"), row?.usable ?? 0)}
                {count("damaged", t("خراب", "Damaged"), row?.damaged ?? 0)}
                <label>
                  {t("یادداشت", "Note")}
                  <input name="note" maxLength="250" defaultValue={row?.note} />
                </label>
                <button
                  className={row ? "" : "addAction"}
                  disabled={busy || !can(profile, row ? "stock.u" : "stock.c")}
                >
                  {t("ثبت بازبینی", "Save inspection")}
                </button>
              </form>
              {row && can(profile, "stock.d") && (
                <button
                  onClick={() =>
                    confirm(t("بازبینی حذف شود؟", "Delete inspection?")) &&
                    run(async () => {
                      await api(
                        "management/stock/" + row.id + "/",
                        null,
                        undefined,
                        "DELETE",
                      );
                      await load();
                    })
                  }
                >
                  {t("حذف بازبینی", "Delete inspection")}
                </button>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
