import "@fontsource-variable/vazirmatn";
import "./styles.css";
import "./sarv.css";
export const metadata = {
  title: "Sarv House | خانه سرو",
  description: "Rooms and reservations at Sarv House",
};
export default function Layout({ children }) {
  return (
    <html lang="fa" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
