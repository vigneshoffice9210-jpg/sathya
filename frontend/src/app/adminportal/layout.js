import "./admin.css";
import { getSettings } from "@backend/lib/data";

export async function generateMetadata() {
  const { site_name } = await getSettings();
  return {
    title: { default: "Admin", template: `%s | Admin – ${site_name}` },
    robots: { index: false, follow: false },
  };
}

export default function AdminRootLayout({ children }) {
  return <div className="admin-root">{children}</div>;
}
