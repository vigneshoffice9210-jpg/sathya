import ConfirmButton from "@/components/admin/ConfirmButton";
import { deleteSubscriberAction, toggleSubscriberAction } from "@backend/actions/admin-actions";
import { requireAdmin } from "@backend/lib/auth";
import { query } from "@backend/lib/db";
import { fmtDate } from "@backend/lib/format";

export const metadata = { title: "Subscribers" };

export default async function SubscribersPage() {
  await requireAdmin({ perm: "subscribers" });
  const rows = await query("SELECT id, email, status, created_at FROM subscribers ORDER BY created_at DESC LIMIT 1000");
  const active = rows.filter((r) => r.status === "subscribed").length;

  return (
    <>
      <div className="a-head a-head--row">
        <div>
          <h1>Newsletter subscribers</h1>
          <p className="a-muted">{active} subscribed · {rows.length - active} unsubscribed</p>
        </div>
        {rows.length > 0 && <a href="/adminportal/subscribers/export" className="a-btn a-btn--primary">Export CSV</a>}
      </div>
      <div className="a-card a-card--flush">
        {rows.length === 0 ? (
          <p className="a-empty">No subscribers yet. People who sign up through the newsletter box in the website footer appear here.</p>
        ) : (
          <div className="a-table-wrap">
            <table className="a-table">
              <thead><tr><th>Email</th><th>Status</th><th>Joined</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {rows.map((s) => (
                  <tr key={s.id}>
                    <td><a href={`mailto:${s.email}`}>{s.email}</a></td>
                    <td><span className={`a-status a-status--${s.status === "subscribed" ? "closed" : "spam"}`}>{s.status === "subscribed" ? "Subscribed" : "Unsubscribed"}</span></td>
                    <td className="a-nowrap">{fmtDate(s.created_at)}</td>
                    <td className="a-actions">
                      <form action={toggleSubscriberAction}>
                        <input type="hidden" name="id" value={s.id} />
                        <button type="submit" className="a-link">{s.status === "subscribed" ? "Unsubscribe" : "Resubscribe"}</button>
                      </form>
                      <form action={deleteSubscriberAction}>
                        <input type="hidden" name="id" value={s.id} />
                        <ConfirmButton className="a-link a-link--danger" confirm={`Permanently delete ${s.email}?`}>Delete</ConfirmButton>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
