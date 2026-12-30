"use client";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useSite, Content } from "../../site";
export default function Page() {
  const [site] = useSite(),
    { slug } = useParams(),
    [en, select] = useState(false);
  const block = site?.blocks?.find(
    (b) => b.placement === "page" && b.slug === slug,
  );
  return (
    <main
      className="storyPage"
      dir={en ? "ltr" : "rtl"}
      lang={en ? "en" : "fa"}
    >
      <header>
        <a href="/">
          {site?.labels?.[en ? "en:Sarv House" : "fa:خانه سرو"] ||
            (en ? "Sarv House" : "خانه سرو")}
        </a>
        <button onClick={() => select(!en)}>{en ? "فارسی" : "English"}</button>
      </header>
      {block ? (
        <Content block={block} en={en} />
      ) : (
        <p>{site ? "صفحه پیدا نشد" : "در حال دریافت…"}</p>
      )}
    </main>
  );
}
