import Link from "next/link";
import ActionForm from "@/components/admin/ActionForm";
import PostFields from "@/components/admin/PostFields";
import { savePostAction } from "@backend/actions/content-actions";
import { requireAdmin } from "@backend/lib/auth";
import { query } from "@backend/lib/db";

export const metadata = { title: "Write a post" };

export default async function NewPost() {
  await requireAdmin({ perm: "blog" });
  const cats = await query("SELECT DISTINCT category FROM blog_posts ORDER BY category");
  return (
    <>
      <p className="a-crumbs"><Link href="/adminportal/blog">Blog posts</Link> / <span>New post</span></p>
      <div className="a-head"><h1>Write a post</h1></div>
      <ActionForm action={savePostAction} hideActions className="a-form a-editor">
        <PostFields categories={cats.map((c) => c.category)} />
      </ActionForm>
    </>
  );
}
