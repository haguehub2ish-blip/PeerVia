import { requireAdmin, supabaseAdmin as db } from "@/lib/adminAuth";

const fail = (error, status = 400) => Response.json({ error }, { status });

export async function GET(request) {
  const { error: authError } = await requireAdmin(request);
  if (authError) return authError;
  const { data, error } = await db
    .from("site_pages")
        .select("*, page_content(blocks), page_cards(*, page_card_benefits(benefits))")
    .order("created_at");
  return error ? fail(error.message, 500) : Response.json({ data });
}

export async function POST(request) {
  const { error: authError } = await requireAdmin(request);
  if (authError) return authError;
  const b = await request.json();
  if (!b.title?.trim()) return fail("A title is required");

  let row;
  if (b.type === "page") {
    const slug = (b.slug || b.title).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    if (!slug) return fail("Use letters or numbers in the title");
    row = { title: b.title.trim(), slug, intro: b.intro || null, published: !!b.published, members_only: !!b.members_only };
  } else {
    if (b.link_url && !/^https?:\/\//i.test(b.link_url)) return fail("Links must start with https://");
    row = { page_id: b.page_id, title: b.title.trim(), description: b.description || null, link_url: b.link_url || null, logo_url: b.logo_url || null };
  }

  const table = b.type === "page" ? "site_pages" : "page_cards";
  const query = b.id ? db.from(table).update(row).eq("id", b.id) : db.from(table).insert(row);
  const { data, error } = await query.select().single();
  if (error) return fail(error.message, 500);

  if (b.type === "page" && Array.isArray(b.blocks)) {
    const { error: e } = await db.from("page_content").upsert({ page_id: data.id, blocks: b.blocks });
    if (e) return fail(e.message, 500);
  }
  if (b.type === "card") {
    const { error: e } = await db.from("page_card_benefits").upsert({ card_id: data.id, benefits: b.benefits || "" });
    if (e) return fail(e.message, 500);
  }
  return Response.json({ data });
}

export async function DELETE(request) {
  const { error: authError } = await requireAdmin(request);
  if (authError) return authError;
  const { id, type } = await request.json();
  const { error } = await db.from(type === "page" ? "site_pages" : "page_cards").delete().eq("id", id);
  return error ? fail(error.message, 500) : Response.json({ success: true });
}