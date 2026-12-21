import ActionForm from "@/components/admin/ActionForm";
import { changePasswordAction, revokeOtherSessionsAction, revokeSessionAction, updateProfileAction } from "@backend/actions/admin-actions";
import AIcon from "@/components/admin/AIcon";
import { listSessions, requireAdmin, SESSION_IDLE_HOURS } from "@backend/lib/auth";
import { query } from "@backend/lib/db";
import { ROLES, roleLabel } from "@backend/lib/permissions";
import { ACTION_LABELS } from "@backend/lib/activity";
import { describeDevice, initials, timeAgo, fmtDateTime } from "@backend/lib/format";

export const metadata = { title: "My account" };

export default async function AccountPage({ searchParams }) {
  const admin = await requireAdmin();
  const sp = await searchParams;
  const [recent, sessions] = await Promise.all([
    query("SELECT action, summary, ip, created_at FROM activity_log WHERE admin_id = ? ORDER BY id DESC LIMIT 8", [admin.id]),
    listSessions(admin.id),
  ]);
  const others = sessions.filter((s) => s.id !== admin.sessionId);
  return (
    <>
      <div className="a-head a-profile">
        <span className="a-avatar a-avatar--xl" aria-hidden="true">{initials(admin.name)}</span>
        <div>
          <h1>{admin.name}</h1>
          <p className="a-muted">{admin.email} · <span className={`a-role a-role--${admin.role}`}>{roleLabel(admin.role)}</span></p>
          <p className="a-small a-muted">{ROLES[admin.role]?.description}</p>
        </div>
      </div>
      <div className="a-grid2">
        <div>
          <section className="a-card">
            <h2>Profile</h2>
            <ActionForm action={updateProfileAction} submitLabel="Save profile">
              <div className="a-field"><label htmlFor="name">Your name</label><input id="name" name="name" required maxLength={100} defaultValue={admin.name} /></div>
              <p className="a-hint">To change your email or role, ask an Administrator.</p>
            </ActionForm>
          </section>
          <section className="a-card">
            <h2>Change password</h2>
            <ActionForm action={changePasswordAction} submitLabel="Update password" resetOnSuccess>
              <div className="a-field"><label htmlFor="current">Current password</label><input id="current" name="current" type="password" required autoComplete="current-password" /></div>
              <div className="a-field">
                <label htmlFor="password">New password</label>
                <input id="password" name="password" type="password" required minLength={10} autoComplete="new-password" />
                <small className="a-hint">At least 10 characters, with letters and numbers.</small>
              </div>
              <div className="a-field"><label htmlFor="confirm">Confirm new password</label><input id="confirm" name="confirm" type="password" required autoComplete="new-password" /></div>
            </ActionForm>
          </section>
        </div>
        <div>
        <section className="a-card" id="devices">
          <h2>Signed-in devices</h2>
          <p className="a-hint">
            You're signed out automatically after {SESSION_IDLE_HOURS} hours without using the admin, and after 7 days at the latest.
            If you see a device you don't recognise, sign it out and change your password.
          </p>
          {sp.signedout && <div className="a-alert a-alert--ok" role="status">{sp.signedout === "all" ? "All other devices have been signed out." : "That device has been signed out."}</div>}
          <ul className="a-devices">
            {sessions.map((s) => {
              const current = s.id === admin.sessionId;
              return (
                <li key={s.id}>
                  <AIcon name={/iPhone|Android/.test(s.user_agent || "") ? "phone" : "globe"} />
                  <div>
                    <strong>{describeDevice(s.user_agent || "")}</strong> {current && <span className="a-pill a-pill--ok">This device</span>}
                    <div className="a-muted a-small" title={`Signed in ${fmtDateTime(s.created_at)}`}>
                      {current ? "Active now" : `Last active ${timeAgo(s.last_seen_at)}`}{s.ip ? ` · IP ${s.ip}` : ""}
                    </div>
                  </div>
                  <form action={revokeSessionAction}>
                    <input type="hidden" name="session_id" value={s.id} />
                    <button type="submit" className="a-btn a-btn--ghost a-btn--sm">{current ? "Sign out" : "Sign out device"}</button>
                  </form>
                </li>
              );
            })}
          </ul>
          {others.length > 0 && (
            <form action={revokeOtherSessionsAction}>
              <button type="submit" className="a-btn a-btn--danger a-btn--sm">Sign out all other devices ({others.length})</button>
            </form>
          )}
        </section>
        <section className="a-card">
          <h2>Your recent activity</h2>
          {recent.length === 0 ? (
            <p className="a-muted">Nothing yet.</p>
          ) : (
            <ul className="a-feed">
              {recent.map((r, i) => (
                <li key={i}>
                  <span className={`a-feed__dot a-feed__dot--${r.action}`} aria-hidden="true" />
                  <div>
                    <div>{r.summary || ACTION_LABELS[r.action] || r.action}</div>
                    <div className="a-muted a-small" title={fmtDateTime(r.created_at)}>{timeAgo(r.created_at)}{r.ip ? ` · IP ${r.ip}` : ""}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
        </div>
      </div>
    </>
  );
}
