import Link from "next/link";
import { notFound } from "next/navigation";
import ActionForm from "@/components/admin/ActionForm";
import ConfirmButton from "@/components/admin/ConfirmButton";
import RevisionHistory from "@/components/admin/RevisionHistory";
import { ServiceFields } from "@/components/admin/ServiceFields";
import { deleteServiceAction, saveServiceAction } from "@backend/actions/content-actions";
import { requireAdmin } from "@backend/lib/auth";
import { can } from "@backend/lib/permissions";
import { query, queryOne } from "@backend/lib/db";
import { mainMenuState } from "@backend/lib/menus";

export const metadata = { title: "Edit service" };

export default async function EditService({ params, searchParams }) {
  const admin = await requireAdmin({ perm: "seo" });
  const { id } = await params;
  const sp = await searchParams;
  const [service, categories] = await Promise.all([
    queryOne("SELECT * FROM services WHERE id = ?", [Number.parseInt(id, 10) || 0]),
    query("SELECT id, name, slug FROM service_categories ORDER BY sort_order, name"),
  ]);
  if (!service) notFound();
  const canEdit = can(admin, "content");
  const cat = categories.find((c) => c.id === service.category_id);
  const menu = can(admin, "menus") ? { state: await mainMenuState(cat ? `/services/${cat.slug}/${service.slug}` : null) } : null;

  return (
    <>
      <p className="a-crumbs"><Link href="/adminportal/services">Services</Link> / <span>{service.title}</span></p>
      <div className="a-head">
        <h1>{canEdit ? "Edit service" : "Edit SEO"}: {service.title}</h1>
      </div>
      {sp.created && <div className="a-alert a-alert--ok">Service created{service.is_published ? " and live on the website" : ""}.</div>}

      <ActionForm action={saveServiceAction} hideActions className="a-form a-editor">
        <ServiceFields service={service} categories={categories} canEdit={canEdit} menu={menu} />
      </ActionForm>

      <div className="a-editor a-editor--below">
        <div className="a-editor__main">
          <RevisionHistory type="service" id={service.id} canRestore={canEdit} restored={sp.restored} restoreError={sp.restore_error} />
        </div>
        {canEdit && (
          <aside className="a-editor__side">
            <section className="a-card a-card--danger">
              <h3>Delete service</h3>
              <p className="a-muted a-small">Removes the page from the website for good. To hide it for now, switch off “Visible on the website” instead.</p>
              <form action={deleteServiceAction}>
                <input type="hidden" name="id" value={service.id} />
                <ConfirmButton confirm={`Delete the service “${service.title}”? Its page will stop working.`}>Delete service</ConfirmButton>
              </form>
            </section>
          </aside>
        )}
      </div>
    </>
  );
}
