"use client";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { submitFormAction } from "@backend/actions/forms-actions";
import useFormToken from "./useFormToken";
import { LIMITS, isInput, validateField, validateSubmission } from "@backend/lib/form-builder";
import { toast } from "./toast";
import { track } from "./track";

const emptyValue = (f) => (f.type === "checkboxes" ? [] : f.type === "checkbox" ? false : "");
const emptyValues = (fields) => Object.fromEntries(fields.filter(isInput).map((f) => [f.key, emptyValue(f)]));
// A value of the right shape for the field (the builder preview can add or retype a field between renders)
const fits = (f, v) => (f.type === "checkboxes" ? Array.isArray(v) : f.type === "checkbox" ? typeof v === "boolean" : typeof v === "string");

/**
 * Renders a form built in Admin → Forms, with the same validation as the server:
 * errors appear when you leave a field, clear as soon as it's fixed, and every field is checked on send.
 * preview: shows the form in the admin builder without sending.
 */
export default function DynamicForm({ form, preview = false, className = "" }) {
  const router = useRouter();
  const fields = form.fields;
  const [rawValues, setValues] = useState(() => emptyValues(fields));
  const values = useMemo(
    () => Object.fromEntries(fields.filter(isInput).map((f) => [f.key, fits(f, rawValues[f.key]) ? rawValues[f.key] : emptyValue(f)])),
    [fields, rawValues]
  );
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [status, setStatus] = useState(null);
  const [pending, start] = useTransition();
  const refs = useRef({});
  const formToken = useFormToken({ lazy: preview }); // the admin preview never sends
  const uid = `f-${form.slug || "preview"}`;
  // In the admin preview the form sits inside the builder's own <form>: no <form> tag and no clashing names
  const fieldName = (f) => (preview ? `${uid}-${f.key}` : f.key);
  const Wrapper = preview ? "div" : "form";

  // In the builder preview the fields change while you type: keep the values that still fit
  const signature = useMemo(() => fields.map((f) => `${f.key}:${f.type}`).join("|"), [fields]);
  useEffect(() => {
    setValues((old) => ({ ...emptyValues(fields), ...Object.fromEntries(Object.entries(old).filter(([k, v]) => fields.some((f) => f.key === k && fits(f, v)))) }));
    setErrors({});
    setTouched({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  const fieldByKey = (k) => fields.find((f) => f.key === k);
  const check = (key, value) => {
    const msg = validateField(fieldByKey(key), value);
    setErrors((e) => ({ ...e, [key]: msg }));
    return msg;
  };

  const setValue = (key, value, validateNow = false) => {
    setValues((v) => ({ ...v, [key]: value }));
    if (validateNow || touched[key] || errors[key]) check(key, value);
    if (status?.type === "error") setStatus(null);
  };
  const onBlur = (key) => {
    setTouched((t) => ({ ...t, [key]: true }));
    check(key, values[key]);
  };

  const onSubmit = (e) => {
    e?.preventDefault();
    const { errors: errs, ok } = validateSubmission(fields, values);
    setErrors(errs);
    setTouched(Object.fromEntries(fields.map((f) => [f.key, true])));
    if (!ok) {
      const first = fields.find((f) => errs[f.key]);
      refs.current[first.key]?.focus();
      const n = Object.keys(errs).length;
      setStatus({ type: "error", text: `Please correct ${n === 1 ? "the highlighted field" : `the ${n} highlighted fields`}.` });
      return;
    }
    if (preview) {
      setStatus({ type: "success", text: `Preview: everything is valid. Visitors would now see: “${form.settings.success_message}”` });
      return;
    }
    const fd = new FormData(e.currentTarget);
    fd.set("_page", window.location.pathname);
    start(async () => {
      try {
        fd.set("_ft", await formToken.ensure());
        const res = await submitFormAction(form.slug, fd);
        if (res.renew) formToken.renew();
        if (!res.ok) {
          if (res.errors) {
            setErrors(res.errors);
            const first = fields.find((f) => res.errors[f.key]);
            if (first) refs.current[first.key]?.focus();
          }
          setStatus({ type: "error", text: res.message });
          return;
        }
        track("generate_lead", { form: form.slug });
        toast("Sent successfully ✓");
        formToken.renew();
        setValues(emptyValues(fields));
        setErrors({});
        setTouched({});
        if (res.redirect) {
          if (res.redirect.startsWith("/")) router.push(res.redirect);
          else window.location.href = res.redirect;
          return;
        }
        setStatus({ type: "success", text: res.message });
      } catch {
        setStatus({ type: "error", text: "We couldn't send the form just now. Please check your connection and try again." });
      }
    });
  };

  const stateClass = (f) => `field${f.width === "half" ? " dform__half" : ""}${errors[f.key] ? " invalid" : touched[f.key] && values[f.key] && !errors[f.key] && f.type !== "checkbox" ? " valid" : ""}`;
  const aria = (f) => ({
    "aria-invalid": errors[f.key] ? true : undefined,
    "aria-required": f.required || undefined,
    "aria-describedby": `${uid}-${f.key}-error${f.help ? ` ${uid}-${f.key}-help` : ""}`,
  });
  const Req = ({ f }) => (f.required ? <span aria-hidden="true"> *</span> : <span className="dform__opt"> (optional)</span>);
  const FieldError = ({ f }) => <span className="field__error" id={`${uid}-${f.key}-error`} aria-live="polite">{errors[f.key]}</span>;
  const Help = ({ f }) => (f.help ? <small className="dform__help" id={`${uid}-${f.key}-help`}>{f.help}</small> : null);

  const renderField = (f, i) => {
    const id = `${uid}-${f.key}`;
    if (f.type === "heading") return <h3 key={`h${i}`} className="dform__heading">{f.label}</h3>;
    if (f.type === "paragraph") return <p key={`p${i}`} className="dform__text">{f.label}</p>;
    const common = { id, name: fieldName(f), onBlur: () => onBlur(f.key), ref: (el) => (refs.current[f.key] = el), ...aria(f) };

    if (f.type === "checkbox") {
      return (
        <div key={f.key} className={`field field--check${errors[f.key] ? " invalid" : ""}`}>
          <label className="check">
            <input type="checkbox" {...common} checked={Boolean(values[f.key])} onChange={(e) => setValue(f.key, e.target.checked, true)} />
            <span>{f.label}{f.required && <span aria-hidden="true" className="dform__star"> *</span>}</span>
          </label>
          <Help f={f} />
          <FieldError f={f} />
        </div>
      );
    }
    if (f.type === "radio" || f.type === "checkboxes") {
      const multi = f.type === "checkboxes";
      const picked = values[f.key];
      return (
        <fieldset key={f.key} className={stateClass(f)} aria-describedby={aria(f)["aria-describedby"]}>
          <legend className="dform__legend">{f.label}<Req f={f} /></legend>
          <Help f={f} />
          <div className="dform__choices">
            {f.options.map((o, j) => (
              <label key={o} className="dform__choice">
                <input
                  type={multi ? "checkbox" : "radio"}
                  name={fieldName(f)}
                  value={o}
                  ref={j === 0 ? (el) => (refs.current[f.key] = el) : undefined}
                  checked={multi ? picked.includes(o) : picked === o}
                  aria-invalid={errors[f.key] ? true : undefined}
                  onChange={(e) => setValue(f.key, multi ? (e.target.checked ? [...picked, o] : picked.filter((x) => x !== o)) : o, true)}
                  onBlur={() => onBlur(f.key)}
                />
                <span>{o}</span>
              </label>
            ))}
          </div>
          <FieldError f={f} />
        </fieldset>
      );
    }

    let control;
    if (f.type === "textarea") {
      const max = Number(f.maxLength) || LIMITS.textarea;
      control = (
        <>
          <textarea {...common} rows={Number(f.rows) || 5} maxLength={max} placeholder={f.placeholder || undefined}
            value={values[f.key]} onChange={(e) => setValue(f.key, e.target.value)} />
          <div className="field__meta">
            <FieldError f={f} />
            <span className="field__count">{values[f.key].length} / {max}</span>
          </div>
        </>
      );
    } else if (f.type === "select") {
      control = (
        <select {...common} value={values[f.key]} onChange={(e) => setValue(f.key, e.target.value, true)}>
          <option value="">{f.placeholder || "Select an option"}</option>
          {f.options.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      );
    } else {
      const typeAttr = { text: "text", email: "email", tel: "tel", number: "number", date: "date", url: "url" }[f.type];
      const auto = f.type === "email" ? "email" : f.type === "tel" ? "tel" : f.type === "url" ? "url" : /name/i.test(f.key) ? "name" : "off";
      control = (
        <input {...common} type={typeAttr} autoComplete={auto} placeholder={f.placeholder || undefined}
          inputMode={f.type === "number" ? (f.integer ? "numeric" : "decimal") : undefined}
          maxLength={f.type === "text" ? Number(f.maxLength) || LIMITS.text : f.type === "email" ? 190 : f.type === "tel" ? 20 : f.type === "url" ? 300 : undefined}
          min={f.type === "number" && f.min !== "" ? f.min : undefined} max={f.type === "number" && f.max !== "" ? f.max : undefined}
          step={f.type === "number" ? (f.integer ? 1 : "any") : undefined}
          value={values[f.key]} onChange={(e) => setValue(f.key, e.target.value)} />
      );
    }
    return (
      <div key={f.key} className={stateClass(f)}>
        <label htmlFor={id}>{f.label}<Req f={f} /></label>
        {control}
        <Help f={f} />
        {f.type !== "textarea" && <FieldError f={f} />}
      </div>
    );
  };

  return (
    <Wrapper className={`form dform ${className}`} {...(preview ? { "data-no-dirty": "" } : { onSubmit, noValidate: true })} aria-labelledby={form.title ? `${uid}-title` : undefined}>
      {form.title && <h2 className="form__title" id={`${uid}-title`}>{form.title}</h2>}
      {form.description && <p className="dform__desc">{form.description}</p>}
      <div className="dform__grid">{fields.map(renderField)}</div>
      <div className="hp" aria-hidden="true">
        <label htmlFor={`${uid}-hp`}>Leave this empty</label>
        <input id={`${uid}-hp`} name={preview ? undefined : "_hp"} type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>
      <button type={preview ? "button" : "submit"} onClick={preview ? () => onSubmit() : undefined} className={`btn btn--primary btn--lg btn--block${pending ? " loading" : ""}`} disabled={pending}>
        <span className="btn__label">{pending ? "Sending…" : form.settings.submit_label || "Submit"}</span>
        <span className="btn__spinner" aria-hidden="true" />
      </button>
      <div className={`form__status${status ? ` ${status.type}` : ""}`} role="status" aria-live="polite">{status?.text}</div>
    </Wrapper>
  );
}
