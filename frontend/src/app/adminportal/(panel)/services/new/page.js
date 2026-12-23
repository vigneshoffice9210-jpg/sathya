import Link from "next/link";
import ActionForm from "@/components/admin/ActionForm";
import { ServiceFields } from "@/components/admin/ServiceFields";
import { saveServiceAction } from "@backend/actions/content-actions";
import { requireAdmin } from "@backend/lib/auth";
import { query } from "@backend/lib/db";
import { can } from "@backend/lib/permissions";

export const metadata = { title: "New service" };

export default async function NewService({ searchParams }) {
  const admin = await requireAdmin({ perm: "content" });
  const { category } = await searchParams;
  const categories = await query("SELECT id, name, slug FROM service_categories ORDER BY sort_order, name");
  return (
    <>
      <p className="a-crumbs"><Link href="/adminportal/services">Services</Link> / <span>New service</span></p>
      <div className="a-head">
        <h1>New service</h1>
        <p className="a-muted">It gets its own page under its category and is listed on the services pages, in the footer and in the contact form. To put it in the main menu, tick “Show in the main menu”.</p>
      </div>
      {categories.length === 0 ? (
        <div className="a-alert a-alert--err">Create a category first.</div>
      ) : (
        <ActionForm action={saveServiceAction} hideActions className="a-form a-editor">
          <ServiceFields service={{ category_id: Number(category) || undefined }} categories={categories} menu={can(admin, "menus") ? { state: null } : null} />
        </ActionForm>
      )}
    </>
  );
}
