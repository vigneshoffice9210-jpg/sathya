import Link from "next/link";
import ActionForm from "@/components/admin/ActionForm";
import CustomPageFields from "@/components/admin/CustomPageFields";
import { saveCustomPageAction } from "@backend/actions/content-actions";
import { requireAdmin } from "@backend/lib/auth";
import { can } from "@backend/lib/permissions";

export const metadata = { title: "New page" };

export default async function NewCustomPage() {
  const admin = await requireAdmin({ perm: "content" });
  return (
    <>
      <p className="a-crumbs"><Link href="/adminportal/pages">Pages</Link> / <span>New page</span></p>
      <div className="a-head">
        <h1>New page</h1>
        <p className="a-muted">For pages like Pricing, Careers or Privacy policy. It gets its own address and is <strong>not</strong> added to the menu unless you tick “Show in the main menu”.</p>
      </div>
      <ActionForm action={saveCustomPageAction} hideActions className="a-form a-editor">
        <CustomPageFields menu={can(admin, "menus") ? { state: null } : null} />
      </ActionForm>
    </>
  );
}
