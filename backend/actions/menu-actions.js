"use server";

import { revalidatePath } from "next/cache";
import { refreshSite } from "../lib/refresh";
import { requireAdmin } from "../lib/auth";
import { logActivity } from "../lib/activity";
import { cleanMenu, MENUS, readMenus, saveMenus } from "../lib/menus";

/** Admin → Menus: saves the main menu, footer links and bottom bar (with their show/hide switches). */
export async function saveMenusAction(_prev, fd) {
  const admin = await requireAdmin({ perm: "menus" });
  const errors = [];
  const values = {};
  for (const key of Object.keys(MENUS)) {
    let list;
    try {
      list = JSON.parse(String(fd.get(key) ?? "[]"));
    } catch {
      errors.push(`${MENUS[key].label}: could not be read – please try again.`);
      continue;
    }
    values[key] = cleanMenu(key, list, errors);
  }
  if (errors.length) return { ok: false, message: [...new Set(errors)].join(" ") };

  const before = await readMenus();
  const changed = Object.keys(values).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(values[k]));
  if (!changed.length) return { ok: true, message: "No changes to save." };
  await saveMenus(values, admin, `Menus: changed ${changed.map((k) => MENUS[k].short).join(", ")}`);
  await logActivity(admin, "update", { type: "menu", id: 0, summary: `Edited the ${changed.map((k) => MENUS[k].short).join(", ")}` });
  refreshSite();
  const shown = values.header_menu.filter((i) => i.show).length;
  return { ok: true, message: `Menus saved. The main menu now shows ${shown} link${shown === 1 ? "" : "s"}.` };
}
