import Link from "next/link";
import ActionForm from "@/components/admin/ActionForm";
import AIcon from "@/components/admin/AIcon";
import { createUserAction } from "@backend/actions/admin-actions";
import { requireAdmin } from "@backend/lib/auth";
import { query } from "@backend/lib/db";
import { can, PERMISSION_LABELS, ROLE_KEYS, ROLES } from "@backend/lib/permissions";
import { initials, timeAgo, fmtDateTime } from "@backend/lib/format";

export const metadata = { title: "Team members" };

const ERRORS = {
  self: "You can't delete your own account.",
  "last-admin": "There must always be at least one active Administrator.",
};

export default async function UsersPage({ searchParams }) {
  const me = await requireAdmin({ perm: "users" });
  const sp = await searchParams;
  const users = await query(
    "SELECT id, name, email, role, is_active, last_login_at, created_at FROM admins ORDER BY FIELD(role, 'administrator', 'editor', 'seo'), name"
  );

  return (
    <>
      <div className="a-head">
        <h1>Team members</h1>
        <p className="a-muted">Give each person their own login with the role that matches their job. Every action they take appears in the activity log.</p>
      </div>
      {ERRORS[sp.error] && <div className="a-alert a-alert--err">{ERRORS[sp.error]}</div>}
      {sp.deleted && <div className="a-alert a-alert--ok">Team member deleted.</div>}

      <div className="a-grid2 a-grid2--wide">
        <section className="a-card a-card--flush">
          <ul className="a-people">
            {users.map((u) => (
              <li key={u.id} className={u.is_active ? undefined : "is-off"}>
                <span className="a-avatar" aria-hidden="true">{initials(u.name)}</span>
                <div className="a-people__main">
                  <strong>{u.name}</strong>{u.id === me.id && <span className="a-muted"> (you)</span>}
                  <div className="a-muted a-small">{u.email}</div>
                </div>
                <div className="a-people__meta">
                  <span className={`a-role a-role--${u.role}`}>{ROLES[u.role]?.label || u.role}</span>
                  {!u.is_active && <span className="a-pill">Deactivated</span>}
                  <span className="a-muted a-small" title={fmtDateTime(u.last_login_at)}>
                    {u.last_login_at ? `Signed in ${timeAgo(u.last_login_at)}` : "Never signed in"}
                  </span>
                </div>
                <Link href={`/adminportal/users/${u.id}`} className="a-btn a-btn--ghost a-btn--sm"><AIcon name="pen" size={15} /> Edit</Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="a-card">
          <h2><AIcon name="plus" /> Add a team member</h2>
          <ActionForm action={createUserAction} submitLabel="Add team member" resetOnSuccess>
            <div className="a-field"><label htmlFor="u-name">Name</label><input id="u-name" name="name" required maxLength={100} /></div>
            <div className="a-field"><label htmlFor="u-email">Email</label><input id="u-email" name="email" type="email" required maxLength={190} autoComplete="off" /></div>
            <fieldset className="a-roles">
              <legend>Role</legend>
              {ROLE_KEYS.map((r) => (
                <label key={r} className="a-rolecard">
                  <input type="radio" name="role" value={r} defaultChecked={r === "editor"} />
                  <span>
                    <strong>{ROLES[r].label}</strong>
                    <small>{ROLES[r].description}</small>
                  </span>
                </label>
              ))}
            </fieldset>
            <div className="a-field">
              <label htmlFor="u-pw">Temporary password</label>
              <input id="u-pw" name="password" type="text" required minLength={10} autoComplete="new-password" />
              <small className="a-hint">At least 10 characters with letters and numbers. Share it privately – they can change it under “My account”.</small>
            </div>
          </ActionForm>
        </section>
      </div>

      <section className="a-card a-card--flush">
        <div className="a-card__head a-card__head--pad"><h2>What each role can do</h2></div>
        <div className="a-table-wrap">
          <table className="a-table a-perm">
            <thead>
              <tr><th>Permission</th>{ROLE_KEYS.map((r) => <th key={r}>{ROLES[r].label}</th>)}</tr>
            </thead>
            <tbody>
              {PERMISSION_LABELS.map(([perm, label]) => (
                <tr key={perm}>
                  <td>{label}</td>
                  {ROLE_KEYS.map((r) => (
                    <td key={r}>{can({ role: r }, perm) ? <span className="a-yes" aria-label="Yes"><AIcon name="check" size={16} /></span> : <span className="a-no" aria-label="No">—</span>}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
