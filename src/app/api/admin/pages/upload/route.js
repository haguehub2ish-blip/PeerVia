import { requireAdmin, supabaseAdmin } from "@/lib/adminAuth";

export async function POST(request) {
  const { error: authError } = await requireAdmin(request);
  if (authError) return authError;
  const file = (await request.formData()).get("file");
  const ext = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" }[file?.type];
  if (!ext || file.size > 4_000_000) return Response.json({ error: "Use a PNG, JPG or WebP under 4 MB" }, { status: 400 });

  const path = `${crypto.randomUUID()}.${ext}`;
  const bucket = supabaseAdmin.storage.from("page-images");
  const { error } = await bucket.upload(path, file, { contentType: file.type });
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ url: bucket.getPublicUrl(path).data.publicUrl });
}