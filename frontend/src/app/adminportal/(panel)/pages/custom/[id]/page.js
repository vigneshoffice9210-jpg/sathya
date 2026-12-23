import Link from "next/link";
import { notFound } from "next/navigation";
import ActionForm from "@/components/admin/ActionForm";
import ConfirmButton from "@/components/admin/ConfirmButton";
import CustomPageFields from "@/components/admin/CustomPageFields";
import RevisionHistory from "@/components/admin/RevisionHistory";
import { deleteCustomPageAction, saveCustomPageAction } from "@backend/actions/content-actions";
import { requireAdmin } from "@backend/lib/auth";
import { queryOne } from "@backend/lib/db";
import { mainMenuState } from "@backend/lib/menus";
import { can } from "@backend/lib/permissions";

export const metadata = { title: "Edit page" };

export default async function EditCustomPage({ params, searchParams }) {
  const admin = await requireAdmin({ perm: "seo" });
  const { id } = await params;
  const sp = await searchParams;
  const page = await queryOne("SELECT * FROM custom_pages WHERE id = ?", [Number.parseInt(id, 10) || 0]);
  if (!page) notFound();
  const canEdit = can(admin, "content");
  const menu = can(admin, "menus") ? { state: await mainMenuState(`/${page.slug}`) } : null;

  return (
    <>
      <p className="a-crumbs"><Link href="/adminportal/pages">Pages</Link> / <span>{page.title}</span></p>
      <div className="a-head"><h1>{canEdit ? "Edit page" : "Edit SEO"}: {page.title}</h1></div>
      {sp.created && (
        <div className="a-alert a-alert--ok">
          Page created{page.is_published ? ` and live at /${page.slug}` : " as a draft"}.{menu?.state?.show ? " It's in the main menu." : ""}
        </div>
      )}

      <ActionForm action={saveCustomPageAction} hideActions className="a-form a-editor">
        <CustomPageFields page={page} canEdit={canEdit} menu={menu} />
      </ActionForm>

      <div className="a-editor a-editor--below">
        <div className="a-editor__main">
          <RevisionHistory type="custom_page" id={page.id} canRestore={canEdit} restored={sp.restored} restoreError={sp.restore_error} />
        </div>
        {canEdit && (
          <aside className="a-editor__side">
            <section className="a-card a-card--danger">
              <h3>Delete page</h3>
              <p className="a-muted a-small">Removes the page and its menu links for good. To take it off the website for now, click “Unpublish”.</p>
              <form action={deleteCustomPageAction}>
                <input type="hidden" name="id" value={page.id} />
                <ConfirmButton confirm={`Delete the page “${page.title}”? Its address /${page.slug} will stop working.`}>Delete page</ConfirmButton>
              </form>
            </section>
          </aside>
        )}
      </div>
    </>
  );
}
