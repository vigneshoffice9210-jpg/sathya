import Link from "next/link";
import ConfirmButton from "./ConfirmButton";
import AIcon from "./AIcon";
import { restoreRevisionAction } from "@backend/actions/content-actions";
import { listRevisions } from "@backend/lib/revisions";
import { fmtDateTime, timeAgo } from "@backend/lib/format";

const RESTORE_ERRORS = {
  gone: "That item no longer exists, so the version can't be restored.",
  slug: "That version uses a URL slug another item now has. Change one of them, then try again.",
};

/** "Version history" box for an edit screen: every saved version, with Compare and Restore. */
export default async function RevisionHistory({ type, id, canRestore = true, restored, restoreError }) {
  const revisions = await listRevisions(type, id, 25);
  return (
    <section className="a-card a-revisions" id="versions">
      <div className="a-card__head">
        <h2><AIcon name="history" /> Version history</h2>
        <span className="a-muted a-small">{revisions.length ? `${revisions.length} saved version${revisions.length > 1 ? "s" : ""}` : ""}</span>
      </div>
      {restored && <div className="a-alert a-alert--ok">Version restored. The website now shows it, and the previous content is kept below in case you need it back.</div>}
      {RESTORE_ERRORS[restoreError] && <div className="a-alert a-alert--err">{RESTORE_ERRORS[restoreError]}</div>}
      {revisions.length === 0 ? (
        <p className="a-muted a-small">No versions yet. Every time you save, a copy is kept here so you can compare or go back to it.</p>
      ) : (
        <ol className="a-timeline">
          {revisions.map((r, i) => (
            <li key={r.id} className={i === 0 ? "is-current" : undefined}>
              <span className="a-timeline__dot" aria-hidden="true" />
              <div className="a-timeline__body">
                <div className="a-timeline__title">
                  {r.note || "Saved"} {i === 0 && <span className="a-pill a-pill--ok">Current</span>}
                </div>
                <div className="a-muted a-small" title={fmtDateTime(r.created_at)}>
                  {r.admin_name || "System"} · {timeAgo(r.created_at)}
                </div>
              </div>
              {i > 0 && (
                <div className="a-timeline__actions">
                  <Link href={`/adminportal/revisions/${r.id}`} className="a-link">Compare</Link>
                  {canRestore && (
                    <form action={restoreRevisionAction}>
                      <input type="hidden" name="revision_id" value={r.id} />
                      <ConfirmButton className="a-link" confirm={`Restore the version from ${fmtDateTime(r.created_at)}? The current content is kept in the history, so you can undo this.`}>
                        Restore
                      </ConfirmButton>
                    </form>
                  )}
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
