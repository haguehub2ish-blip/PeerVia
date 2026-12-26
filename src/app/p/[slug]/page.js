"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Navbar from "@/Components/Navbar";
import { supabase } from "@/lib/supabase";
import { Block } from "@/Components/PageBlocks";

export default function CustomPage() {
  const { slug } = useParams();
  const [page, setPage] = useState(undefined);
  const [member, setMember] = useState(false);

  useEffect(() => {
    async function load() {
      const { data: auth } = await supabase.auth.getSession();
      const loggedIn = !!auth?.session;
      setMember(loggedIn);
      const { data } = await supabase
        .from("site_pages")
                .select(loggedIn ? "*, page_content(blocks), page_cards(*, page_card_benefits(benefits))" : "*, page_content(blocks), page_cards(*)")
        .eq("slug", slug)
        .eq("published", true)
        .maybeSingle();
      setPage(data);
    }
    load();
  }, [slug]);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="max-w-4xl mx-auto px-6 py-12">
        {page === undefined && <p className="text-muted text-sm">Loading...</p>}
        {page === null && <p className="text-muted text-sm">Page not found.</p>}
        {page && !member && page.members_only && (
          <div className="bg-surface border border-border rounded-lg p-8 text-center">
            <p className="text-3xl mb-3">🔒</p>
            <h1 className="font-display text-2xl text-ink mb-2">Sign in to view this page</h1>
            <p className="text-muted text-sm mb-5">Create a free PeerVia account or log in to continue.</p>
            <div className="flex justify-center gap-3">
              <a href="/login" className="border border-border text-ink text-sm px-4 py-2 rounded-lg">Log in</a>
              <a href="/signup" className="bg-primary text-white text-sm px-4 py-2 rounded-lg">Sign up</a>
            </div>
          </div>
        )}
        {page && (member || !page.members_only) && (
          <>
            <h1 className="font-display text-4xl text-ink mb-3">{page.title}</h1>
            <p className="text-muted mb-10 whitespace-pre-line">{page.intro}</p>
                        <div className="space-y-4 mb-8">
              {page.page_content?.blocks?.map((b) => <Block key={b.id} b={b} />)}
            </div>
            {page.page_cards.length === 0 && !page.page_content?.blocks?.length && (
              <div className="bg-surface border border-border rounded-lg p-8 text-center">
                <p className="text-3xl mb-3">🚧</p>
                <h2 className="font-display text-xl text-ink mb-2">This page is under construction</h2>
                <p className="text-muted text-sm">We're working on it. Check back soon!</p>
              </div>
            )}
            <div className="grid sm:grid-cols-2 gap-5">
              {page.page_cards.map((c) => (
                <div key={c.id} className="bg-surface border border-border rounded-lg p-6">
                                    {c.logo_url && (
                    <img src={c.logo_url} alt={`${c.title} logo`} className="h-20 w-full object-contain bg-white rounded-lg p-2 mb-4" />
                  )}
                  <h2 className="font-display text-xl text-ink mb-2">{c.title}</h2>
                  <p className="text-muted text-sm mb-4 whitespace-pre-line">{c.description}</p>
                  {member ? (
                    <p className="text-ink text-sm whitespace-pre-line">{c.page_card_benefits?.benefits}</p>
                  ) : (
                    <a href="/signup" className="text-primary text-sm underline">Create an account to see the benefits</a>
                  )}
                  {c.link_url && (
                    <a href={c.link_url} target="_blank" rel="noopener noreferrer" className="block mt-4 text-sm text-primary">Visit website →</a>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
}