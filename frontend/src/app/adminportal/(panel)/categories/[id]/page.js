import Link from "next/link";
import { notFound } from "next/navigation";
import ActionForm from "@/components/admin/ActionForm";
import RevisionHistory from "@/components/admin/RevisionHistory";
import { CategoryFields } from "@/components/admin/ServiceFields";
import { saveCategoryAction } from "@backend/actions/content-actions";
import { requireAdmin } from "@backend/lib/auth";
import { can } from "@backend/lib/permissions";
import { queryOne } from "@backend/lib/db";

export const metadata = { title: "Edit category" };

export default async function EditCategory({ params, searchParams }) {
  const admin = await requireAdmin({ perm: "seo" });
  const { id } = await params;
  const sp = await searchParams;
  const category = await queryOne("SELECT * FROM service_categories WHERE id = ?", [Number.parseInt(id, 10) || 0]);
  if (!category) notFound();
  const canEdit = can(admin, "categories");
  return (
    <>
      <p className="a-crumbs"><Link href="/adminportal/services">Services</Link> / <span>{category.name}</span></p>
      <div className="a-head"><h1>{canEdit ? "Edit category" : "Edit SEO"}: {category.name}</h1></div>
      <ActionForm action={saveCategoryAction} hideActions className="a-form a-editor">
        <CategoryFields category={category} canEdit={canEdit} />
      </ActionForm>
      <div className="a-editor a-editor--below">
        <div className="a-editor__main">
          <RevisionHistory type="category" id={category.id} canRestore={canEdit} restored={sp.restored} restoreError={sp.restore_error} />
        </div>
      </div>
    </>
  );
}
