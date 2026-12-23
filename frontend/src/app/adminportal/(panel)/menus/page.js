import Link from "next/link";
import ActionForm from "@/components/admin/ActionForm";
import MenuEditor from "@/components/admin/MenuEditor";
import { saveMenusAction } from "@backend/actions/menu-actions";
import { requireAdmin } from "@backend/lib/auth";
import { can } from "@backend/lib/permissions";
import { MENU_MAX_ITEMS, MENUS, menuLinkOptions, readMenus } from "@backend/lib/menus";

export const metadata = { title: "Menus" };

export default async function MenusPage() {
  const admin = await requireAdmin({ perm: "menus" });
  const [menus, options] = await Promise.all([readMenus(), menuLinkOptions()]);

  return (
    <>
      <div className="a-head">
        <h1>Menus</h1>
        <p className="a-muted">
          Choose which links appear in the header and footer. New pages and services are <strong>not</strong> added automatically:
          add them here with “Add from your site”, or tick “Show in the main menu” on their edit screen. Switch a link off to hide it without losing it.
        </p>
      </div>

      <ActionForm action={saveMenusAction} submitLabel="Save menus" className="a-form a-menus">
        <section className="a-card">
          <MenuEditor name="header_menu" label={MENUS.header_menu.label} items={menus.header_menu} options={options}
            maxShown={MENUS.header_menu.maxShown} maxItems={MENU_MAX_ITEMS} hint={MENUS.header_menu.hint} />
        </section>
        <section className="a-card">
          <MenuEditor name="footer_menu" label={MENUS.footer_menu.label} items={menus.footer_menu} options={options}
            maxShown={MENUS.footer_menu.maxShown} maxItems={MENU_MAX_ITEMS} hint={MENUS.footer_menu.hint} />
        </section>
        <section className="a-card">
          <MenuEditor name="footer_bottom_menu" label={MENUS.footer_bottom_menu.label} items={menus.footer_bottom_menu} options={options}
            maxShown={MENUS.footer_bottom_menu.maxShown} maxItems={MENU_MAX_ITEMS} hint={MENUS.footer_bottom_menu.hint} />
        </section>
      </ActionForm>

      <p className="a-muted a-small" style={{ marginTop: 16 }}>
        The header button (“Get a Free Quote”) and the footer’s list of services are set in{" "}
        {can(admin, "settings") ? <Link href="/adminportal/settings">Site settings</Link> : "Site settings (Administrators)"}.
      </p>
    </>
  );
}
