import Link from "next/link";
import { notFound } from "next/navigation";
import ActionForm from "@/components/admin/ActionForm";
import ConfirmButton from "@/components/admin/ConfirmButton";
import PostFields from "@/components/admin/PostFields";
import RevisionHistory from "@/components/admin/RevisionHistory";
import { deletePostAction, savePostAction } from "@backend/actions/content-actions";
import { requireAdmin } from "@backend/lib/auth";
import { can } from "@backend/lib/permissions";
import { query, queryOne } from "@backend/lib/db";

export const metadata = { title: "Edit post" };

export default async function EditPost({ params, searchParams }) {
  const admin = await requireAdmin({ perm: "blog" });
  const { id } = await params;
  const sp = await searchParams;
  const [post, cats] = await Promise.all([
    queryOne("SELECT p.*, a.name AS author_name FROM blog_posts p LEFT JOIN admins a ON a.id = p.author_id WHERE p.id = ?", [Number.parseInt(id, 10) || 0]),
    query("SELECT DISTINCT category FROM blog_posts ORDER BY category"),
  ]);
  if (!post) notFound();

  return (
    <>
      <p className="a-crumbs"><Link href="/adminportal/blog">Blog posts</Link> / <span>{post.title}</span></p>
      <div className="a-head"><h1>Edit post</h1></div>
      {sp.created && <div className="a-alert a-alert--ok">Post created{post.status === "published" ? " and published" : " as a draft"}.</div>}

      <ActionForm action={savePostAction} hideActions className="a-form a-editor">
        <PostFields post={post} categories={cats.map((c) => c.category)} />
      </ActionForm>

      <div className="a-editor a-editor--below">
        <div className="a-editor__main">
          <RevisionHistory type="post" id={post.id} restored={sp.restored} restoreError={sp.restore_error} />
        </div>
        <aside className="a-editor__side">
          {can(admin, "content") || post.author_id === admin.id ? (
            <section className="a-card a-card--danger">
              <h3>Delete post</h3>
              <p className="a-muted a-small">Removes the post for good. To take it off the website for now, click “Unpublish”.</p>
              <form action={deletePostAction}>
                <input type="hidden" name="id" value={post.id} />
                <ConfirmButton confirm={`Delete the post “${post.title}” permanently?`}>Delete post</ConfirmButton>
              </form>
            </section>
          ) : (
            <section className="a-card">
              <h3>Delete post</h3>
              <p className="a-muted a-small">Only the post's author, an editor or an administrator can delete it. You can unpublish it instead.</p>
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
