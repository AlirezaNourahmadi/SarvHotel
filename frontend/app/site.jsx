import { useState, useEffect } from "react";
import labels from "./labels.json";
export function imageUrl(id) {
  return "/api/v1/site/images/" + id + "/";
}
export function useSite() {
  const [site, apply] = useState(null);
  useEffect(() => {
    fetch("/api/v1/site/", { cache: "no-store",signal:AbortSignal.timeout(10000) })
      .then((r) => (r.ok ? r.json() : null))
      .then(apply)
      .catch(() => apply(null));
  }, []);
  useEffect(() => {
    if (!site) return;
    const style = document.documentElement.style;
    style.setProperty(
      "--guestLogin",
      site.photos.login
        ? "url(" + imageUrl(site.photos.login) + ")"
        : "url(/anar.jpg)",
    );
    for (const [key, value] of Object.entries({
      gold: site.accent || "#bd9152",
      bodySize: (site.font_size || 16) + "px",
      green: site.primary,
      ink: site.ink,
      paper: site.paper,
      round: site.radius + "px",
    }))
      style.setProperty("--" + key, value);
    for (const key of ["hero", "login", "checkout"])
      style.setProperty(
        "--" + key,
        "url(" +
          (site.photos[key] ? imageUrl(site.photos[key]) : "/courtyard.jpg") +
          ")",
      );
  }, [site]);
  return [site, apply];
}
export default function Site(props) {
  const {site,profile,t,apply}=props;
  const [failed,fail]=useState(false)
  function retry(){
    fail(false)
    fetch("/api/v1/site/",{cache:"no-store",signal:AbortSignal.timeout(10000)}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(apply).catch(()=>fail(true))
  }
  useEffect(()=>{if(!site)retry()},[])
  if(!site)return <section className="studio"><p>{failed?t("دریافت تنظیمات سایت ناموفق بود","Settings unavailable"):t("در حال دریافت تنظیمات","Loading settings")}</p><button onClick={retry}>{t("تلاش مجدد","Retry")}</button></section>
  if(!profile.is_site_admin)return <section className="studio"><h2>{t("نسخهٔ منتشرشده","Published website")}</h2><p>{t("پیش‌نمایش مدیر هتل فقط خواندنی است. انتشار و ویرایش با مدیر وب‌سایت است.","Read-only preview. Site administrators manage publishing.")}</p><div className="swatches">{[site.primary,site.paper,site.ink,site.accent].filter(Boolean).map((color,i)=><span key={i}><i style={{background:color}}/>{color}</span>)}</div><iframe title={t("نمای مهمان","Guest preview")} src="/?preview=guest" className="guestFrame"/></section>
  return <Editor {...props}/>
}
function Editor({ site, apply, api, run, t, en, busy }) {
  const [draft, set] = useState(site),
    [q, search] = useState(""),
    [done, mark] = useState(false);
  const [versions, history] = useState([]),
    [saved, save] = useState(null);
  const [baseline, base] = useState(null);
  useEffect(() => {
    let active = true;
    Promise.all([api("site/versions/"), api("site/draft/")])
      .then(([rows, d]) => {
        if (!active) return;
        history(rows);
        save(d);
        base(rows[0]?.content);
        if (rows[0]) set(rows[0].content);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (!baseline) set(site);
  }, [site]);
  if (!draft)
    return <p>{t("در انتظار تنظیمات سایت", "Waiting for settings")}</p>;
  function edit(values) {
    mark(false);
    set((old) => ({ ...old, ...values }));
  }
  const pic = (key) =>
    draft.photos[key]
      ? imageUrl(draft.photos[key])
      : key === "about"
        ? "/pool.jpg"
        : "/courtyard.jpg";
  return (
    <section className="studio">
      <div
        className="sample"
        style={{
          backgroundImage:
            "linear-gradient(90deg,#10282844,#102828ed),url(" +
            pic("hero") +
            ")",
          borderRadius: draft.radius,
        }}
      >
        <h2>
          {draft.labels[en ? "en:Courtyard calm" : "fa:آرامش در دل حیاط"] ||
            t("آرامش در دل حیاط", "Courtyard calm")}
        </h2>
        <span style={{ background: draft.primary, borderRadius: draft.radius }}>
          {draft.labels[en ? "en:Check availability" : "fa:جستجوی اتاق"] ||
            t("جستجوی اتاق", "Check availability")}
        </span>
      </div>
      <div className="portalTop">
        <button
          disabled={busy}
          onClick={() =>
            run(async () => {
              const published = await api("site/publish/", draft);
              apply(published);
              base(published);
              set(published);
              save(null);
              try {
                history(await api("site/versions/"));
              } catch {}
              mark(true);
            })
          }
        >
          {t("انتشار تغییرات", "Publish changes")}
        </button>
        <button disabled={busy} onClick={() => edit(baseline || site)}>
          {t("لغو ویرایش", "Discard")}
        </button>
        <button
          disabled={busy}
          onClick={() =>
            run(async () =>
              save(await api("site/draft/", draft, undefined, "PUT")),
            )
          }
        >
          {t("ذخیره پیش‌نویس", "Save draft")}
        </button>
        {saved && (
          <>
            <button onClick={() => edit(saved)}>
              {t("باز کردن پیش‌نویس", "Load draft")}
            </button>
            <button
              onClick={() =>
                run(async () => {
                  await api("site/draft/", null, undefined, "DELETE");
                  save(null);
                })
              }
            >
              {t("حذف پیش‌نویس", "Delete draft")}
            </button>
          </>
        )}
        {done && <b>{t("منتشر شد", "Published")}</b>}
      </div>
      <details className="versions">
        <summary>
          {t("تاریخچه انتشار", "Version history")} · {versions.length}
        </summary>
        {versions.map((v) => (
          <p key={v.id}>
            #{v.id} ·{" "}
            {new Date(v.published_at).toLocaleString(en ? "en" : "fa")}{" "}
            <button onClick={() => edit(v.content)}>
              {t("بازگردانی در ویرایشگر", "Restore to editor")}
            </button>
          </p>
        ))}
      </details>
      <Composer {...{ draft, edit, t, en, api, run, busy }} />
      <article>
        <h2>{t("رنگ و شکل", "Palette and shape")}</h2>
        <div className="palette">
          {Object.entries({
            primary: t("دکمه‌ها", "Buttons"),
            paper: t("زمینه", "Background"),
            ink: t("متن", "Text"),
          }).map(([k, label]) => (
            <label key={k}>
              {label}
              <input
                type="color"
                value={draft[k]}
                onChange={(e) => edit({ [k]: e.target.value })}
              />
            </label>
          ))}
          <label>
            {t("گردی گوشه", "Corner radius")} · {draft.radius}
            <input
              type="range"
              min="0"
              max="36"
              value={draft.radius}
              onChange={(e) => edit({ radius: Number(e.target.value) })}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={draft.show_about}
              onChange={(e) => edit({ show_about: e.target.checked })}
            />
            {t("نمایش درباره هتل", "Show hotel story")}
          </label>
        </div>
      </article>
      <article>
        <h2>{t("تصاویر سایت", "Site photos")}</h2>
        <div className="palette">
          {Object.entries({
            hero: t("تصویر اصلی", "Hero"),
            about: t("درباره هتل", "Story"),
            login: t("ورود", "Login"),
            logo: t("نشان", "Logo"),
            checkout: t("پرداخت", "Checkout"),
          }).map(([key, title]) => (
            <div key={key}>
              {(key !== "logo" || draft.photos.logo) && (
                <img src={pic(key)} alt={title} />
              )}
              <label>
                {title}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={busy}
                  onChange={(e) => {
                    const file = e.target.files[0];
                    if (!file) return;
                    const body = new FormData();
                    body.set("image", file);
                    run(async () => {
                      const { id } = await api("site/images/", body);
                      edit({ photos: { ...draft.photos, [key]: id } });
                    });
                  }}
                />
              </label>
              {draft.photos[key] && (
                <button
                  disabled={busy}
                  onClick={() => {
                    const photos = { ...draft.photos };
                    delete photos[key];
                    edit({ photos });
                  }}
                >
                  {t("پیش‌فرض", "Default")}
                </button>
              )}
            </div>
          ))}
        </div>
      </article>
      <article>
        <h2>{t("متن‌ها و دکمه‌ها", "Copy and buttons")}</h2>
        <input
          type="search"
          placeholder={t("جست‌وجوی متن", "Find text")}
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        {labels
          .filter((pair) =>
            pair.some((x) => x.toLowerCase().includes(q.toLowerCase())),
          )
          .map(([fa, eng]) => (
            <div className="copy" key={fa + eng}>
              {[fa, eng].map((val, i) => {
                const key = (i ? "en:" : "fa:") + val;
                return (
                  <label key={key} dir={i ? "ltr" : "rtl"}>
                    {val}
                    <input
                      maxLength="600"
                      placeholder={val}
                      value={draft.labels[key] || ""}
                      onChange={(e) => {
                        const labels = { ...draft.labels };
                        if (e.target.value) labels[key] = e.target.value;
                        else delete labels[key];
                        edit({ labels });
                      }}
                    />
                  </label>
                );
              })}
            </div>
          ))}
      </article>
    </section>
  );
}

export function Content({ block: b, en }) {
  const title = (en && b.title_en) || b.title;
  return (
    <section className="siteBlock">
      {b.image && <img src={imageUrl(b.image)} alt={title} />}
      <div>
        <h2>{title}</h2>
        <p>{(en && b.text_en) || b.text}</p>
        {b.link && (b.button || b.button_en) && (
          <a href={b.link}>{(en && b.button_en) || b.button}</a>
        )}
      </div>
    </section>
  );
}
function Composer({ draft, edit, t, en, api, run, busy }) {
  const blocks = draft.blocks || [];
  function replace(i, patch) {
    edit({ blocks: blocks.map((b, k) => (k === i ? { ...b, ...patch } : b)) });
  }
  function move(i, j) {
    if (i === j || j < 0 || j >= blocks.length) return;
    const next = blocks.slice();
    next.splice(j, 0, ...next.splice(i, 1));
    edit({ blocks: next });
  }
  return (
    <article>
      <h2>{t("چیدمان و صفحات", "Sections and pages")}</h2>
      <div className="palette">
        <label>
          {t("رنگ تأکیدی", "Accent")}
          <input
            type="color"
            value={draft.accent || "#bd9152"}
            onChange={(e) => edit({ accent: e.target.value })}
          />
        </label>
        <label>
          {t("اندازه نوشته", "Font size")} · {draft.font_size || 16}
          <input
            type="range"
            min="14"
            max="20"
            value={draft.font_size || 16}
            onChange={(e) => edit({ font_size: Number(e.target.value) })}
          />
        </label>
        <label>
          {t("تلفن و نشانی پایین صفحه", "Footer contact")}
          <input
            value={draft.contact || ""}
            maxLength={200}
            onChange={(e) => edit({ contact: e.target.value })}
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={!!draft.about_first}
            onChange={(e) => edit({ about_first: e.target.checked })}
          />
          {t("معرفی هتل قبل از اتاق‌ها", "Story before rooms")}
        </label>
      </div>
      {blocks.map((b, i) => (
        <details
          key={i}
          draggable
          onDragStart={(e) =>
            e.dataTransfer.setData("application/x-sarv", String(i))
          }
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const n = e.dataTransfer.getData("application/x-sarv");
            if (n) move(+n, i);
          }}
        >
          <summary>
            ⠿　{i + 1} · {b.title}　{b.visible ? "" : t("مخفی", "Hidden")}
          </summary>
          <div className="recordTools">
            <button disabled={i === 0} onClick={() => move(i, i - 1)}>
              ↑
            </button>
            <button
              disabled={i === blocks.length - 1}
              onClick={() => move(i, i + 1)}
            >
              ↓
            </button>
            <button onClick={() => replace(i, { visible: !b.visible })}>
              {b.visible ? t("مخفی کردن", "Hide") : t("نمایش", "Show")}
            </button>
            <button
              onClick={() => {
                if (
                  confirm(
                    t("از این پیش‌نویس حذف شود؟", "Remove from this draft?"),
                  )
                )
                  edit({ blocks: blocks.filter((_, k) => k !== i) });
              }}
            >
              {t("حذف", "Remove")}
            </button>
          </div>
          <label>
            {t("جایگاه", "Placement")}
            <select
              value={b.placement}
              onChange={(e) => replace(i, { placement: e.target.value })}
            >
              <option value="before">
                {t("بالای اتاق‌ها", "Above rooms")}
              </option>
              <option value="after">{t("پایین صفحه", "Below rooms")}</option>
              <option value="page">{t("صفحه مستقل", "Standalone page")}</option>
            </select>
          </label>
          <div className="palette">
            {Object.entries({
              title: "عنوان",
              title_en: "English title",
              text: "متن",
              text_en: "English copy",
              button: "دکمه",
              button_en: "English button",
              link: "مسیر داخلی",
              slug: "نامک صفحه",
            }).map(([field, label]) => {
              const Tag = field.startsWith("text") ? "textarea" : "input";
              return (
                <label key={field}>
                  {en ? field : label}
                  <Tag
                    value={b[field]}
                    onChange={(e) => replace(i, { [field]: e.target.value })}
                  />
                </label>
              );
            })}
          </div>
          {b.placement === "page" && <bdi>/pages/{b.slug}</bdi>}
          <label>
            {t("عکس بخش", "Section image")}
            <input
              type="file"
              disabled={busy}
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const file = e.target.files[0];
                if (!file) return;
                const body = new FormData();
                body.set("image", file);
                run(async () =>
                  replace(i, { image: (await api("site/images/", body)).id }),
                );
              }}
            />
          </label>
          {b.image && (
            <button onClick={() => replace(i, { image: null })}>
              {t("حذف عکس", "Remove image")}
            </button>
          )}
          <Content block={b} en={en} />
        </details>
      ))}
      <button
        className="addAction"
        disabled={blocks.length >= 30}
        onClick={() =>
          edit({
            blocks: [
              ...blocks,
              {
                title: "بخش جدید",
                title_en: "",
                text: "",
                text_en: "",
                link: "",
                button: "",
                button_en: "",
                visible: true,
                image: null,
                slug: "page-" + Date.now(),
                placement: "after",
              },
            ],
          })
        }
      >
        {t("افزودن بخش یا صفحه", "Add section or page")}
      </button>
    </article>
  );
}
