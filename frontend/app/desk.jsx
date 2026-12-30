import Site from "./site";
import Inventory from "./inventory";
import {
  TreePine,
  LayoutDashboard,
  ShoppingBag,
  ListChecks,
  BellRing,
  ConciergeBell,
  BedDouble,
  Users,
  Flower2,
  Contact,
  LogOut,
} from "lucide-react";
import { Finance, Suppliers } from "./finance";
import { Wallet, Truck } from "lucide-react";
import Operations from "./operations";
import Management from "./management";
export const roles = {
  site: ["مدیر وب‌سایت", "Website administrator"],
  guest: ["مهمان", "Guest"],
  manager: ["مدیریت", "Manager"],
  receptionist: ["پذیرش", "Reception"],
  supervisor: ["سرپرست", "Supervisor"],
  cleaner: ["خانه‌داری", "Housekeeping"],
  provider: ["خدمات", "Service provider"],
  supplier: ["تأمین‌کننده", "Supplier"],
  staff: ["کارمند عمومی", "General staff"],
};
export function roleOf(p) {
  if (p.is_site_admin && !p.is_manager) return "site";
  return p.is_manager
    ? "manager"
    : p.is_supplier
      ? "supplier"
      : p.is_supervisor
        ? "supervisor"
        : p.is_reception
          ? "receptionist"
          : p.is_cleaner
            ? "cleaner"
            : p.is_provider
              ? "provider"
              : p.is_staff
                ? "staff"
                : "guest";
}
export const landing = (r) =>
  r === "guest"
    ? "/"
    : "/dashboard" +
      ({
        manager: "",
        site: "/site",
        supplier: "/orders",
        provider: "/services",
        receptionist: "/reception",
      }[r] ?? "/tasks");
export default function Desk(props) {
  const {
      profile: p,
      path,
      t,
      en,
      language,
      logout,
      go,
      message,
      busy,
    } = props,
    m = p.is_manager;
  const tabs = [
    ["", LayoutDashboard, m, "نمای کلی", "Overview"],
    [
      "reception",
      BellRing,
      m || p.is_reception,
      "رزرو و پذیرش",
      "Front desk",
      "reception",
    ],
    ["rooms", BedDouble, m, "اتاق‌ها", "Room inventory", "management/rooms"],
    ["inventory", ListChecks, m, "اموال اتاق‌ها", "Room assets"],
    ["amenities", Flower2, m, "امکانات", "Amenities", "management/amenities"],
    [
      "services",
      ConciergeBell,
      p.is_staff,
      "خدمات اقامت",
      "Services",
      "stay-services",
    ],
    ["tasks", ListChecks, p.is_staff, "کارتابل کارها", "Work queue"],
    ["finance", Wallet, m, "امور مالی", "Finance"],
    ["suppliers", Truck, m, "تأمین‌کنندگان", "Suppliers"],
    ["orders", ShoppingBag, m || p.is_supplier, "تدارکات", "Procurement"],
    [
      "staff",
      Contact,
      m,
      "پرونده کارکنان",
      "Staff directory",
      "management/staff",
    ],
    [
      "accounts",
      Users,
      m,
      "حساب‌ها و نقش‌ها",
      "Accounts",
      "management/accounts",
    ],
    ["site", Flower2, p.is_site_admin, "ظاهر سایت", "Site appearance"],
  ].filter((row) => row[2]);
  const url = (k) => "/dashboard" + (k ? "/" + k : ""),
    current = tabs.find(([k]) => url(k) === path);
  return (
    <div className={m || p.is_site_admin ? "desk" : "desk staffDesk"}>
      <aside>
        <strong>
          <TreePine /> {t("خانه سرو", "Sarv House")}
        </strong>
        <small>
          {t(...roles[roleOf(p)])} · {p.display_name || p.username}
        </small>
        <div className="tabs">
          {tabs.map(([k, Icon, , fa, eng]) => (
            <button
              key={k}
              aria-current={current?.[0] === k ? "page" : undefined}
              onClick={() => go(url(k))}
            >
              <Icon />
              {t(fa, eng)}
            </button>
          ))}
        </div>
        <button onClick={logout}>
          <LogOut />
          {t("خروج", "Sign out")}
        </button>
      </aside>
      <main aria-busy={busy}>
        <div className="portalTop">
          <span>
            {t("خانه سرو", "Sarv House")}　 /　{" "}
            {current && t(current[3], current[4])}
          </span>
          <time>
            {new Date().toLocaleDateString(en ? "en" : "fa-IR", {
              dateStyle: "full",
            })}
          </time>
          <button onClick={() => language(!en)}>{t("English", "فارسی")}</button>
        </div>
        <h1>
          {current
            ? t(current[3], current[4])
            : t("دسترسی ندارید", "Access denied")}
        </h1>
        <p role="status">
          {message || (busy ? t("در حال دریافت…", "Loading…") : "")}
        </p>
        {current &&
          (current[0] === "site" ? (
            <Site {...props} />
          ) : current[0] === "inventory" ? (
            <Inventory {...props} />
          ) : current[0] === "finance" ? (
            <Finance {...props} />
          ) : current[0] === "suppliers" ? (
            <Suppliers {...props} />
          ) : current[5] ? (
            <Management key={path} {...props} area={current[5]} />
          ) : (
            <Operations key={path} {...props} tab={current[0]} />
          ))}
      </main>
    </div>
  );
}
