import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import LoginForm from "@/components/admin/LoginForm";
import { getCurrentAdmin } from "@backend/lib/auth";
import { safeNext } from "@backend/lib/format";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }) {
  const { next, expired } = await searchParams;
  if (await getCurrentAdmin()) redirect(safeNext(next));

  return (
    <div className="a-login">
      <div className="a-login__card">
        <Link href="/" className="a-login__logo" aria-label="Back to website">
          <Image src="/logo.png" alt="Sathya Infosystems" width={190} height={54} preload />
        </Link>
        <h1>Sign in to the admin panel</h1>
        <p className="a-muted">Manage enquiries, services, subscribers and site settings.</p>
        {expired && (
          <div className="a-alert a-alert--warn" role="status">
            You were signed out because your session ended (inactivity, a password change, or signing out from another device). Please sign in again.
          </div>
        )}
        <LoginForm next={next} />
        <p className="a-muted a-small" style={{ marginTop: 20 }}>
          <Link href="/">← Back to website</Link>
        </p>
      </div>
    </div>
  );
}
