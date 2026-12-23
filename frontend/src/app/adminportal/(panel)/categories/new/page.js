import Link from "next/link";
import ActionForm from "@/components/admin/ActionForm";
import { CategoryFields } from "@/components/admin/ServiceFields";
import { saveCategoryAction } from "@backend/actions/content-actions";
import { requireAdmin } from "@backend/lib/auth";

export const metadata = { title: "New category" };

export default async function NewCategory() {
  await requireAdmin({ perm: "categories" });
  return (
    <>
      <p className="a-crumbs"><Link href="/adminportal/services">Services</Link> / <span>New category</span></p>
      <div className="a-head"><h1>New category</h1></div>
      <ActionForm action={saveCategoryAction} hideActions className="a-form a-editor">
        <CategoryFields />
      </ActionForm>
    </>
  );
}
