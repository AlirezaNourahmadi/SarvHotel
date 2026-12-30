import { useState, useEffect } from "react";
import labels from "./labels.json";
export function imageUrl(id) {
  return "/api/v1/site/images/" + id + "/";
}
export function useSite() {
  const [site, apply] = useState(null);
  useEffect(() => {
    fetch("/api/v1/site/", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then(apply)
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (!site) return;
    const style = document.documentElement.style;
    for (const [key, value] of Object.entries({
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
export default function Site({ site, apply, api, run, t, en, busy }) {
  const [draft, set] = useState(site),
    [q, search] = useState(""),
    [done, mark] = useState(false);
  useEffect(() => set(site), [site]);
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
              apply(await api("site/publish/", draft));
              mark(true);
            })
          }
        >
          {t("انتشار تغییرات", "Publish changes")}
        </button>
        <button disabled={busy} onClick={() => edit(site)}>
          {t("لغو ویرایش", "Discard")}
        </button>
        {done && <b>{t("منتشر شد", "Published")}</b>}
      </div>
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
