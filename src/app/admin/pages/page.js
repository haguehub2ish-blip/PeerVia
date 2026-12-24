"use client";
import { useEffect, useState } from "react";
import Navbar from "@/Components/Navbar";
import { supabase } from "@/lib/supabase";

async function api(method, body) {
  const { data } = await supabase.auth.getSession();
  const res = await fetch("/api/admin/pages", {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${data?.session?.access_token}` },
    body: body && JSON.stringify(body),
  });
  return res.json();
}

const input = "w-full border border-border rounded-lg px-3 py-2 text-sm bg-background text-ink";

function Editor({ initial, fields, onDone }) {
  const [form, setForm] = useState(initial);
  const set = (k, v) => setForm({ ...form, [k]: v });

  async function send(method) {
    if (method === "DELETE" && !window.confirm("Delete this?")) return;
    const out = await api(method, form);
    if (out.error) return alert(out.error);
    if (!initial.id) setForm(initial);
    onDone();
  }

  return (
    <div className="space-y-2 border border-border rounded-lg p-4 bg-surface">
      {fields.map(([key, label]) => (
        <textarea key={key} rows={key === "title" || key === "link_url" ? 1 : 3} placeholder={label}
          className={input} value={form[key] || ""} onChange={(e) => set(key, e.target.value)} />
      ))}
      {form.type === "page" && (
        <label className="flex gap-2 text-sm text-ink">
          <input type="checkbox" checked={!!form.published} onChange={(e) => set("published", e.target.checked)} />
          Published (shows in the menu)
        </label>
      )}
      <button onClick={() => send("POST")} className="bg-ink text-white text-sm px-4 py-2 rounded-lg mr-3">
        {initial.id ? "Save" : "Add"}
      </button>
      {initial.id && <button onClick={() => send("DELETE")} className="text-red-600 text-sm">Delete</button>}
    </div>
  );
}

const pageFields = [["title", "Page title"], ["intro", "Intro text"]];
const cardFields = [["title", "Name"], ["description", "Public description"], ["benefits", "Benefits (members only)"], ["link_url", "Website (https://...)"]];

export default function AdminPages() {
  const [pages, setPages] = useState([]);
  const [error, setError] = useState("");

  async function load() {
    const out = await api("GET");
    setError(out.error || "");
    setPages(out.data || []);
  }
  useEffect(() => { load(); }, []);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="max-w-3xl mx-auto px-6 py-12 space-y-6">
        <h1 className="font-display text-3xl text-ink">Pages</h1>
        {error && <p className="text-red-600 text-sm">{error}</p>}
        <p className="text-muted text-sm">New page</p>
        <Editor initial={{ type: "page" }} fields={pageFields} onDone={load} />
        {pages.map((p) => (
          <details key={p.id} className="border border-border rounded-lg p-4">
            <summary className="cursor-pointer text-ink">{p.title} (/p/{p.slug})</summary>
            <div className="space-y-4 mt-4">
              <Editor initial={{ ...p, type: "page", page_cards: undefined }} fields={pageFields} onDone={load} />
              <p className="text-muted text-sm">Cards / partners</p>
              {p.page_cards.map((c) => (
                <Editor key={c.id} fields={cardFields} onDone={load}
                  initial={{ ...c, type: "card", benefits: c.page_card_benefits?.benefits, page_card_benefits: undefined }} />
              ))}
              <Editor initial={{ type: "card", page_id: p.id }} fields={cardFields} onDone={load} />
            </div>
          </details>
        ))}
      </main>
    </div>
  );
}