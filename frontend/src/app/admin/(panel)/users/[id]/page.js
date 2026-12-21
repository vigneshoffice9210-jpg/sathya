import Link from "next/link";
import { notFound } from "next/navigation";
import ActionForm from "@/components/admin/ActionForm";
import ConfirmButton from "@/components/admin/ConfirmButton";
import { deleteUserAction, saveUserAction } from "@backend/actions/admin-actions";
import { requireAdmin } from "@backend/lib/auth";
import { query, queryOne } from "@backend/lib/db";
import { ROLE_KEYS, ROLES } from "@backend/lib/permissions";
import { ACTION_LABELS } from "@backend/lib/activity";
import { fmtDateTime, initials, timeAgo } from "@backend/lib/format";

export const metadata = { title: "Edit team member" };

export default async function EditUser({ params }) {
  const me = await requireAdmin({ perm: "users" });
  const { id } = await params;
  const user = await queryOne("SELECT id, name, email, role, is_active, last_login_at, created_at FROM admins WHERE id = ?", [Number.parseInt(id, 10) || 0]);
  if (!user) notFound();
  const isSelf = user.id === me.id;
  const recent = await query("SELECT action, summary, created_at FROM activity_log WHERE admin_id = ? ORDER BY id DESC LIMIT 10", [user.id]);

  return (
    <>
      <p className="a-crumbs"><Link href="/admin/users">Team members</Link> / <span>{user.name}</span></p>
      <div className="a-head a-profile">
        <span className="a-avatar a-avatar--xl" aria-hidden="true">{initials(user.name)}</span>
        <div>
          <h1>{user.name}</h1>
          <p className="a-muted">Joined {fmtDateTime(user.created_at)} · {user.last_login_at ? `last signed in ${timeAgo(user.last_login_at)}` : "never signed in"}</p>
        </div>
      </div>

      <div className="a-grid2">
        <div>
          <section className="a-card">
            <h2>Details &amp; access</h2>
            <ActionForm action={saveUserAction} submitLabel="Save team member">
              <input type="hidden" name="id" value={user.id} />
              <div className="a-form__row">
                <div className="a-field"><label htmlFor="name">Name</label><input id="name" name="name" required maxLength={100} defaultValue={user.name} /></div>
                <div className="a-field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" required maxLength={190} defaultValue={user.email} /></div>
              </div>
              {isSelf ? (
                <p className="a-alert a-alert--info">You can&apos;t change your own role or deactivate yourself – ask another Administrator.</p>
              ) : (
                <>
                  <fieldset className="a-roles">
                    <legend>Role</legend>
                    {ROLE_KEYS.map((r) => (
                      <label key={r} className="a-rolecard">
                        <input type="radio" name="role" value={r} defaultChecked={user.role === r} />
                        <span><strong>{ROLES[r].label}</strong><small>{ROLES[r].description}</small></span>
                      </label>
                    ))}
                  </fieldset>
                  <label className="a-switch">
                    <input type="checkbox" name="is_active" defaultChecked={!!user.is_active} />
                    <span className="a-switch__track" aria-hidden="true" />
                    <span>Account active (can sign in)</span>
                  </label>
                </>
              )}
              <div className="a-field">
                <label htmlFor="password">Set a new password</label>
                <input id="password" name="password" type="text" minLength={10} autoComplete="new-password" placeholder="Leave empty to keep the current password" />
                <small className="a-hint">Use this if they forgot their password. They&apos;ll be signed out everywhere.</small>
              </div>
            </ActionForm>
          </section>
          {!isSelf && (
            <section className="a-card a-card--danger">
              <h3>Delete account</h3>
              <p className="a-muted a-small">Removes their login and chat messages. Blog posts they wrote are kept. To block access but keep the record, switch “Account active” off instead.</p>
              <form action={deleteUserAction}>
                <input type="hidden" name="id" value={user.id} />
                <ConfirmButton confirm={`Delete ${user.name}'s account permanently?`}>Delete {user.name}</ConfirmButton>
              </form>
            </section>
          )}
        </div>
        <section className="a-card">
          <div className="a-card__head">
            <h2>Recent activity</h2>
            <Link href={`/admin/activity?who=${user.id}`} className="a-link">Full history</Link>
          </div>
          {recent.length === 0 ? <p className="a-muted">No activity yet.</p> : (
            <ul className="a-feed">
              {recent.map((r, i) => (
                <li key={i}>
                  <span className={`a-feed__dot a-feed__dot--${r.action}`} aria-hidden="true" />
                  <div>
                    <div>{r.summary || ACTION_LABELS[r.action]}</div>
                    <div className="a-muted a-small" title={fmtDateTime(r.created_at)}>{timeAgo(r.created_at)}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
