import { can } from "./team";
import { useEffect, useState } from "react";
import { categories } from "./explore";

export default function Inventory({ profile, api, run, t, busy, en }) {
  const [catalog, library] = useState(null),
    [type, choose] = useState(""),
    [draft, edit] = useState({}),
    [query, search] = useState("");
  const [rooms, setRooms] = useState([]),
    [items, setItems] = useState([]),
    [stock, setStock] = useState([]),
    [id, pick] = useState("");
  async function load() {
    const [r, i, s, c] = await Promise.all(
      ["rooms", "class-items", "stock", "catalog"].map((k) =>
        api("management/" + k + "/"),
      ),
    );
    library(c);
    setRooms(r);
    setItems(i);
    setStock(s);
  }
  useEffect(() => {
    run(load);
  }, []);
  if(catalog===null)return <p>{busy?t("در حال دریافت اموال…","Loading inventory…"):<button onClick={()=>run(load)}>{t("تلاش مجدد","Retry")}</button>}</p>;
  const room = rooms.find((r) => r.id === Number(id)) || rooms[0];
  const selected = type || room?.room_type || "twin",
    matches = rooms.filter((x) =>
      [x.title, x.title_en, x.id]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
    );
  function selectRoom(value) {
    pick(value);
    choose("");
    edit({});
  }
  const required = items.filter((i) => i.room_type === selected);
  const actual = stock.filter(
    (i) => i.room === room?.id && room?.room_type === selected,
  );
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
          ...(template ? { room_type: selected } : { room: room.id }),
        },
        undefined,
        old ? "PUT" : "POST",
      );
      await load();
      if (template) edit({});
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
      <div className="stockPick">
        <label>
          {t("جستجوی اتاق", "Find room")}
          <input
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <label>
          {t("انتخاب اتاق", "Choose room")}
          <select
            value={room?.id || ""}
            onChange={(e) => selectRoom(e.target.value)}
          >
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>
                #{r.id} · {(en && r.title_en) || r.title} ·{" "}
                {t(...categories[r.room_type])}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("الگوی نوع اتاق", "Class template")}
          <select
            value={selected}
            onChange={(e) => {
              choose(e.target.value);
              edit({});
            }}
          >
            {Object.entries(categories).map(([k, v]) => (
              <option key={k} value={k}>
                {t(...v)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="roomRail">
        {matches.map((r) => (
          <button
            type="button"
            key={r.id}
            aria-pressed={room?.id === r.id && selected === r.room_type}
            onClick={() => selectRoom(String(r.id))}
          >
            #{r.id} · {(en && r.title_en) || r.title}
            <small>{t(...categories[r.room_type])}</small>
          </button>
        ))}
        {!matches.length && t("موردی پیدا نشد", "No rooms found")}
      </div>
      <div key={selected + "-" + room?.id}>
        <h2>
          {t("الگوی کلاس", "Class template")} · {t(...categories[selected])} ·{" "}
          {required.length}
        </h2>
        <p>
          {t(
            "این استاندارد بین همه اتاق‌های هم‌نوع مشترک است. تغییر آن موجودی واقعی را عوض نمی‌کند.",
            "Standards apply to every room in this class. Actual counts remain independent.",
          )}
        </p>
        <div className="recipeGrid">
          {required.map((r) => (
            <section key={r.id}>
              <small>{r.category}</small>
              <b>
                {r.item} × {r.required} {r.unit}
              </b>
              <span>{r.specification}</span>
              {can(profile, "class-items.u") && (
                <button
                  onClick={() => {
                    edit(r);
                    document
                      .querySelector(".recipeForm")
                      ?.scrollIntoView({ block: "center" });
                  }}
                >
                  {t("ویرایش استاندارد", "Edit requirement")}
                </button>
              )}
              {can(profile, "class-items.d") && (
                <button
                  className="danger"
                  onClick={() =>
                    confirm(
                      t("از الگوی کلاس حذف شود؟", "Remove from class?"),
                    ) &&
                    run(async () => {
                      await api(
                        "management/class-items/" + r.id + "/",
                        null,
                        undefined,
                        "DELETE",
                      );
                      edit({});
                      await load();
                    })
                  }
                >
                  {t("حذف از الگو", "Remove requirement")}
                </button>
              )}
            </section>
          ))}
        </div>
        {(can(profile, "class-items.c") || can(profile, "class-items.u")) && (
          <form
            className="recipeForm"
            key={JSON.stringify(draft)}
            onSubmit={(e) => save(e, true)}
          >
            <label>
              {t("از فهرست اقلام", "Catalog")}
              <select
                defaultValue=""
                onChange={(e) => {
                  const x = catalog.find(
                    (c) => c.id === Number(e.target.value),
                  );
                  edit(required.find((r) => r.item === x?.item) || x || {});
                }}
              >
                <option value="">
                  {t("سفارشی یا انتخاب از فهرست", "Custom or select an item")}
                </option>
                {catalog.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.category} · {c.item}
                  </option>
                ))}
              </select>
            </label>
            {item(draft.item || "")}
            <label>
              {t("گروه", "Group")}
              <input name="category" defaultValue={draft.category || ""} />
            </label>
            <label>
              {t("مدل یا مشخصات", "Model or specification")}
              <input
                name="specification"
                defaultValue={draft.specification || ""}
              />
            </label>
            <label>
              {t("واحد", "Unit")}
              <input name="unit" defaultValue={draft.unit || ""} />
            </label>
            {count(
              "required",
              t("تعداد استاندارد", "Required"),
              draft.required || 1,
              1,
            )}
            <button className="addAction" disabled={busy}>
              {t("ثبت یا اصلاح الگو", "Save requirement")}
            </button>
          </form>
        )}
        {!room || room.room_type !== selected ? (
          <p>
            {t(
              "برای ثبت موجودی واقعی، اتاقی از همین نوع را انتخاب کنید.",
              "Select a matching room to inspect stock.",
            )}
          </p>
        ) : (
          <>
            <h2>
              {t("بازبینی اموال", "Inspect assets")} · {room.title}
            </h2>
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
                        className={
                          "pill " + (!row ? "" : shortage ? "s3" : "s1")
                        }
                      >
                        {!row
                          ? t("بررسی نشده", "Unchecked")
                          : shortage
                            ? t("کسری ", "Short ") + shortage
                            : t("کامل", "Complete")}
                      </span>
                      {row && (
                        <time>
                          　{new Date(row.inspected_at).toLocaleString()}
                        </time>
                      )}
                      <p>
                        {target?.specification} {target?.unit}
                      </p>
                      {target?.specification &&
                        row &&
                        target.specification !== row.specification && (
                          <p>
                            {t(
                              "مدل ثبت‌شده با استاندارد متفاوت است یا بررسی نشده",
                              "Specification mismatch or unverified",
                            )}
                          </p>
                        )}
                    </>
                  ) : (
                    <h3>{t("قلم اضافه", "Extra item")}</h3>
                  )}
                  <form data-edit={name} onSubmit={(e) => save(e, false)}>
                    {item(name)}
                    <label>
                      {t("مشخصات واقعی", "Actual model")}
                      <input
                        name="specification"
                        maxLength={180}
                        defaultValue={row?.specification || ""}
                      />
                    </label>
                    {count("usable", t("سالم", "Usable"), row?.usable ?? 0)}
                    {count("damaged", t("خراب", "Damaged"), row?.damaged ?? 0)}
                    <label>
                      {t("یادداشت", "Note")}
                      <input
                        name="note"
                        maxLength="250"
                        defaultValue={row?.note}
                      />
                    </label>
                    <button
                      className={row ? "" : "addAction"}
                      disabled={
                        busy || !can(profile, row ? "stock.u" : "stock.c")
                      }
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
          </>
        )}{" "}
      </div>
    </section>
  );
}
