"use client";
import { useEffect, useRef, useState } from "react";
import AIcon from "./AIcon";

/**
 * Image picker: upload a file from the computer OR paste an image link, with a live preview.
 * The server action uses the uploaded file when one is chosen, otherwise the link.
 * onPreview(src, isNewFile): optional, called when the shown image changes (e.g. to read the logo's colours).
 */
export default function ImageField({ name, fileName, label = "Image", value = "", hint, placeholder = "https://…", previewClass = "", onPreview }) {
  const [url, setUrl] = useState(value || "");
  const [preview, setPreview] = useState(value || "");
  const [fileLabel, setFileLabel] = useState("");
  const fileRef = useRef(null);

  useEffect(() => {
    if (!fileLabel) setPreview(url);
  }, [url, fileLabel]);

  const onFile = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 2 * 1024 * 1024) {
      alert("Images must be 2 MB or smaller.");
      e.target.value = "";
      return;
    }
    setFileLabel(f.name);
    const src = URL.createObjectURL(f);
    setPreview(src);
    onPreview?.(src, true);
  };
  const clearFile = () => {
    if (fileRef.current) fileRef.current.value = "";
    setFileLabel("");
    setPreview(url);
  };

  return (
    <div className="a-field a-imgfield">
      <span className="a-label">{label}</span>
      <div className={`a-imgfield__preview ${previewClass}`}>
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="" onError={(e) => (e.currentTarget.style.opacity = 0.15)} onLoad={(e) => (e.currentTarget.style.opacity = 1)} />
        ) : (
          <span className="a-imgfield__empty"><AIcon name="image" size={28} /> No image</span>
        )}
      </div>
      <div className="a-imgfield__row">
        <label className="a-btn a-btn--ghost a-btn--sm a-upload">
          <AIcon name="up" size={15} /> {fileLabel ? "Change file" : "Upload"}
          <input ref={fileRef} type="file" name={fileName} accept="image/png,image/jpeg,image/webp,image/gif" onChange={onFile} />
        </label>
        {fileLabel && (
          <span className="a-imgfield__file">
            {fileLabel} <button type="button" className="a-link" onClick={clearFile}>Remove</button>
          </span>
        )}
      </div>
      {!fileLabel && (
        <input name={name} value={url} onChange={(e) => setUrl(e.target.value)} maxLength={500} placeholder={placeholder} aria-label={`${label} link`} />
      )}
      {fileLabel && <input type="hidden" name={name} value={url} />}
      <small className="a-hint">{hint || "PNG, JPG, WEBP or GIF up to 2 MB – or paste an image link."}</small>
    </div>
  );
}
