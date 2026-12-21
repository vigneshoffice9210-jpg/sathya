import DynamicForm from "./DynamicForm";
import { getPublicForm } from "@backend/lib/forms";

/** A form placed in a blog post with [[form:slug]]. Shows nothing if the form is missing or switched off. */
export default async function EmbeddedForm({ slug }) {
  const form = await getPublicForm(slug);
  if (!form) return null;
  return <div className="dform-embed"><DynamicForm form={form} /></div>;
}
