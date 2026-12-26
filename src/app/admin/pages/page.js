"use client";
import { useEffect, useState } from "react";
import Navbar from "@/Components/Navbar";
import { supabase } from "@/lib/supabase";
import BlockBuilder from "@/Components/PageBlocks";

async function api(method, body) {
  try {
    const { data } = await supabase.auth.getSession();
    const res = await fetch("/api/admin/pages", {
      method,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${data?.session?.access_token}` },
      body: body && JSON.stringify(body),
    });
    return await res.json();
  } catch {
    return { error: "Couldn't reach the server. Please try again." };
  }
}

const box = "bg-surface border border-border rounded-xl p-5 space-y-4";
const primary = "bg-primary text-white text-sm font-semibold px-4 py-2 rounded-lg disabled:opacity-50";
const secondary = "border border-border text-ink text-sm px-4 py-2 rounded-lg";

function Field({ label, hint, value, onChange, rows = 1 }) {
  const props = {
    value: value || "",
    onChange: (e) => onChange(e.target.value),
    className: "mt-1 w-full border border-border rounded-lg px-3 py-2 text-sm bg-background text-ink",
  };
  return (
    <label className="block">
      <span className="text-sm font-semibold text-ink">{label}</span>
      {hint && <span className="block text-xs text-muted">{hint}</span>}
      {rows > 1 ? <textarea rows={rows} {...props} /> : <input {...props} />}
    </label>
  );
}

export default function AdminPages() {
  const [pages, setPages] = useState([]);
  const [form, setForm] = useState(null); // page being added or edited
  const [card, setCard] = useState(null); // card being added or edited
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const current = pages.find((p) => p.id === form?.id);
  const fail = (text) => setMsg({ text, bad: true });
  const canLeave = () => !dirty || window.confirm("You have unsaved changes. Discard them?");

  async function load() {
    const out = await api("GET");
    if (out.error) return fail(out.error);
    setPages(out.data || []);
  }
  useEffect(() => { load(); }, []);

  function openPage(p) {
    if (!canLeave()) return;
        setForm(p ? { id: p.id, slug: p.slug, title: p.title, intro: p.intro, published: p.published, members_only: p.members_only, blocks: p.page_content?.blocks || [], type: "page" } : { type: "page", published: false, blocks: [] });
    setCard(null);
    setDirty(false);
    setMsg(null);
  }

  function openCard(c) {
    if (!canLeave()) return;
    // Discard any unsaved page edits too
        if (dirty && current) setForm({ ...form, title: current.title, intro: current.intro, published: current.published, members_only: current.members_only, blocks: current.page_content?.blocks || [] });
    setCard(c ? { ...c, type: "card", benefits: c.page_card_benefits?.benefits } : { type: "card", page_id: form.id });
    setDirty(false);
    setMsg(null);
  }

  const editPage = (k, v) => { setForm({ ...form, [k]: v }); setDirty(true); };
  const editCard = (k, v) => { setCard({ ...card, [k]: v }); setDirty(true); };

  async function save(item) {
    if (item.type === "page" && card && dirty) return fail("Save or cancel the card you're working on first.");
    setBusy(true);
    const out = await api("POST", item);
    setBusy(false);
    if (out.error) return fail(out.error.includes("duplicate") ? "A page with this title already exists." : out.error);
    if (item.type === "page") setForm({ ...item, id: out.data.id, slug: out.data.slug });
    else setCard(null);
    setDirty(false);
    setMsg({ text: `"${item.title}" saved ✓` });
    load();
  }

  async function remove(item) {
    if (!window.confirm(`Delete "${item.title}"? This can't be undone.`)) return;
    const out = await api("DELETE", { id: item.id, type: item.type });
    if (out.error) return fail(out.error);
    if (item.type === "page") setForm(null);
    setCard(null);
    setDirty(false);
    setMsg({ text: "Deleted ✓" });
    load();
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
        <a href="/admin" className="text-sm text-muted">← Admin Dashboard</a>
        <h1 className="font-display text-3xl text-ink my-3">Website Pages</h1>

        <div className="grid md:grid-cols-[240px_1fr] gap-6 items-start">
          <aside className="space-y-2">
            <button onClick={() => openPage(null)} className={`${primary} w-full`}>+ New page</button>
            {pages.map((p) => (
              <button key={p.id} onClick={() => openPage(p)}
                className={`w-full text-left border rounded-lg px-3 py-2 ${form?.id === p.id ? "border-primary bg-primary/10" : "border-border"}`}>
                <span className="block text-sm font-semibold text-ink">{p.title}</span>
                <span className="text-xs text-muted">{p.published ? "🟢 Live" : "⚪ Draft"}</span>
              </button>
            ))}
          </aside>

          <section className="space-y-5 min-w-0">
            {msg && (
              <p role="status" className={`rounded-lg px-4 py-3 text-sm ${msg.bad ? "bg-red-50 text-red-700" : "bg-green-50 text-green-800"}`}>{msg.text}</p>
            )}
            {!form && <p className={`${box} text-muted text-sm`}>Pick a page to edit, or press “+ New page”.</p>}

            {form && (
              <>
                <div className="border-l-4 border-primary pl-3">
                  <p className="text-xs uppercase tracking-wide text-primary font-semibold">{form.id ? "✏️ Editing page" : "➕ Adding a new page"}</p>
                  <h2 className="font-display text-2xl text-ink">{current?.title || form.title || "Untitled page"}</h2>
                  {current?.published && (
                    <a href={`/p/${current.slug}`} target="_blank" className="text-sm text-primary underline">View live page ↗</a>
                  )}
                </div>

                <div className={box}>
                  <h3 className="font-display text-lg text-ink">1. Page details</h3>
                  <Field label="Page title" hint="Shown at the top of the page and in the ☰ menu" value={form.title} onChange={(v) => editPage("title", v)} />
                  <Field label="Intro text" hint="A short description under the title (optional)" rows={3} value={form.intro} onChange={(v) => editPage("intro", v)} />
                  <label className="flex gap-2 text-sm text-ink">
                    <input type="checkbox" checked={!!form.published} onChange={(e) => editPage("published", e.target.checked)} />
                    Publish (page goes live)
                  </label>
                  <label className="flex gap-2 text-sm text-ink">
                    <input type="checkbox" checked={!!form.members_only} onChange={(e) => editPage("members_only", e.target.checked)} />
                    🔒 Only signed-in users can view this page
                  </label>
                  <BlockBuilder key={form.id || "new"} blocks={form.blocks} onChange={(v) => editPage("blocks", v)} />
                  <div className="flex gap-3 flex-wrap">
                    <button disabled={busy || !form.title?.trim()} onClick={() => save(form)} className={primary}>
                      {form.id ? "Save changes" : "Create page"}
                    </button>
                    {form.id && <button onClick={() => remove(form)} className="text-red-600 text-sm">Delete page</button>}
                  </div>
                </div>

                <div className={box}>
                  <h3 className="font-display text-lg text-ink">2. Cards (e.g. partners)</h3>
                  {!form.id && <p className="text-sm text-muted">Create the page first, then add cards here.</p>}
                  {current?.page_cards?.length === 0 && <p className="text-sm text-muted">No cards yet, so visitors see “under construction”.</p>}
                  {current?.page_cards?.map((c) => (
                    <div key={c.id} className="flex justify-between items-center gap-3 border border-border rounded-lg px-3 py-2">
                      <span className="text-sm text-ink">{c.title}</span>
                      <button onClick={() => openCard(c)} className={secondary}>Edit</button>
                    </div>
                  ))}
                  {form.id && !card && <button onClick={() => openCard(null)} className={secondary}>+ Add card</button>}

                  {card && (
                    <div className="border-2 border-primary rounded-lg p-4 space-y-3">
                      <p className="text-sm font-semibold text-primary">{card.id ? "✏️ Editing card" : "➕ Adding a new card"} on “{current?.title}”</p>
                                           <div>
                        <span className="block text-sm font-semibold text-ink">Logo</span>
                        <span className="block text-xs text-muted mb-2">PNG, JPG or WebP, under 4 MB</span>
                        {card.logo_url && (
                          <div className="flex items-center gap-3 mb-2">
                            <img src={card.logo_url} alt="Logo preview" className="h-16 max-w-40 object-contain bg-white rounded p-1" />
                            <button type="button" onClick={() => editCard("logo_url", null)} className="text-red-600 text-sm">Remove logo</button>
                          </div>
                        )}
                        <input type="file" accept="image/png,image/jpeg,image/webp" className="text-sm"
                          onChange={async (e) => {
                            const file = e.target.files[0];
                            if (!file) return;
                            setBusy(true);
                            try {
                              const { data } = await supabase.auth.getSession();
                              const body = new FormData();
                              body.append("file", file);
                              const res = await fetch("/api/admin/pages/upload", { method: "POST", headers: { Authorization: `Bearer ${data?.session?.access_token}` }, body });
                              const out = await res.json();
                              if (out.url) {
                                setCard((c) => c && { ...c, logo_url: out.url });
                                setDirty(true);
                              } else fail(out.error || "Upload failed");
                            } catch {
                              fail("Upload failed. Use an image under 4 MB.");
                            }
                            setBusy(false);
                          }} />
                      </div>
                      <Field label="Name" value={card.title} onChange={(v) => editCard("title", v)} />
                      <Field label="Description" hint="🌍 Everyone can see this" rows={3} value={card.description} onChange={(v) => editCard("description", v)} />
                      <Field label="Benefits" hint="🔒 Only people with an account can see this" rows={3} value={card.benefits} onChange={(v) => editCard("benefits", v)} />
                      <Field label="Website" hint="Optional, starting with https://" value={card.link_url} onChange={(v) => editCard("link_url", v)} />
                      <div className="flex gap-3 flex-wrap">
                        <button disabled={busy || !card.title?.trim()} onClick={() => save(card)} className={primary}>
                          {card.id ? "Save card" : "Add card"}
                        </button>
                        <button onClick={() => { if (canLeave()) { setCard(null); setDirty(false); } }} className={secondary}>Cancel</button>
                        {card.id && <button onClick={() => remove(card)} className="text-red-600 text-sm">Delete card</button>}
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}