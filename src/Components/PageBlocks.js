"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabase";

const safe = (url) => (/^(https?:\/\/|\/(?!\/))/i.test(url || "") ? url : undefined);
const input = "w-full border border-border rounded-lg px-3 py-2 text-sm bg-background text-ink";
const names = { heading: "🔤 Heading", text: "📝 Text", image: "🖼️ Photo", button: "🔘 Button", box: "✨ Highlight box", divider: "➖ Line" };

export function Block({ b }) {
  const align = b.align === "center" ? "text-center" : "text-left";
  if (b.type === "divider") return <hr className="border-border my-4" />;
  if (b.type === "heading") return <h2 className={`font-display text-2xl text-ink ${align}`}>{b.text || "Heading"}</h2>;
  if (b.type === "image")
    return safe(b.url) ? <img src={b.url} alt={b.text || ""} className="max-w-full rounded-lg mx-auto" /> : <p className="text-muted text-sm text-center">No photo yet</p>;
  if (b.type === "button")
    return <div className={align}><a href={safe(b.url)} className="inline-block bg-primary text-white px-5 py-2 rounded-lg text-sm">{b.text || "Button"}</a></div>;
  return <p className={`whitespace-pre-line text-ink ${align} ${b.type === "box" ? "bg-surface border border-border rounded-lg p-5" : ""}`}>{b.text || "Your text"}</p>;
}

export default function BlockBuilder({ blocks = [], onChange }) {
  const [selected, setSelected] = useState(null);
  const [status, setStatus] = useState("");
  const update = (id, patch) => onChange(blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)));

  function add(type) {
    const id = crypto.randomUUID();
    onChange([...blocks, { id, type }]);
    setSelected(id);
  }

  function move(i, step) {
    const next = [...blocks];
    [next[i], next[i + step]] = [next[i + step], next[i]];
    onChange(next);
  }

  async function upload(id, file) {
    if (!file) return;
    setStatus("Uploading...");
    try {
      const { data } = await supabase.auth.getSession();
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/admin/pages/upload", { method: "POST", headers: { Authorization: `Bearer ${data?.session?.access_token}` }, body });
      const out = await res.json();
      if (out.url) update(id, { url: out.url });
      setStatus(out.error || "");
    } catch {
      setStatus("Upload failed. Use an image under 4 MB.");
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-sm font-semibold text-ink">Page content: click an item to edit it</p>
      <div className="flex flex-wrap gap-2">
        {Object.entries(names).map(([type, label]) => (
          <button type="button" key={type} onClick={() => add(type)} className="border border-border rounded-lg px-3 py-2 text-sm text-ink">+ {label}</button>
        ))}
      </div>
      <div className="border border-dashed border-border rounded-lg p-4 space-y-3 bg-background">
        {!blocks.length && <p className="text-muted text-sm text-center">Your page is empty. Add something above.</p>}
        {blocks.map((b, i) => (
          <div key={b.id} onClick={(e) => { e.preventDefault(); setSelected(b.id); }}
            className={`cursor-pointer rounded-lg p-2 border-2 ${selected === b.id ? "border-primary" : "border-transparent hover:border-border"}`}>
            <Block b={b} />
            {selected === b.id && (
              <div className="mt-3 space-y-2" onClick={(e) => e.stopPropagation()}>
                {["heading", "text", "box", "button", "image"].includes(b.type) && (
                  <textarea className={input} rows={b.type === "text" || b.type === "box" ? 4 : 1} value={b.text || ""}
                    placeholder={b.type === "image" ? "Describe the photo" : "Type here"} onChange={(e) => update(b.id, { text: e.target.value })} />
                )}
                {b.type === "button" && <input className={input} placeholder="Link: https://... or /mentors" value={b.url || ""} onChange={(e) => update(b.id, { url: e.target.value })} />}
                {b.type === "image" && <input type="file" accept="image/png,image/jpeg,image/webp" className="text-sm" onChange={(e) => upload(b.id, e.target.files[0])} />}
                {status && <p className="text-sm text-muted">{status}</p>}
                <div className="flex flex-wrap gap-3 text-sm text-ink">
                  <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className="disabled:opacity-30">↑ Up</button>
                  <button type="button" disabled={i === blocks.length - 1} onClick={() => move(i, 1)} className="disabled:opacity-30">↓ Down</button>
                  {!["image", "divider"].includes(b.type) && (
                    <button type="button" onClick={() => update(b.id, { align: b.align === "center" ? "left" : "center" })}>⇔ Align</button>
                  )}
                  <button type="button" onClick={() => onChange(blocks.filter((x) => x.id !== b.id))} className="text-red-600">Remove</button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}