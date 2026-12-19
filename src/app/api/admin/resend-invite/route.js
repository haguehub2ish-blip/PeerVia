import { createClient } from "@supabase/supabase-js";
import { Resend } from "resend";
import { renderEmail, paragraph, escapeHtml } from "@/lib/emailShell";
import { createSetupLink } from "@/lib/mentorInvite";

const resend = new Resend(process.env.RESEND_API_KEY);

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

export async function POST(request) {
  const authHeader = request.headers.get("authorization");
  const token = authHeader?.replace("Bearer ", "");

  if (!token) {
    return Response.json({ error: "Not authenticated" }, { status: 401 });
  }

  const { data: userData, error: userError } = await supabaseAdmin.auth.getUser(token);

  if (userError || !userData?.user) {
    return Response.json({ error: "Invalid session" }, { status: 401 });
  }

  const adminEmails = (process.env.ADMIN_EMAILS || "").split(",").map((e) => e.trim());
  if (!adminEmails.includes(userData.user.email)) {
    return Response.json({ error: "Not authorized" }, { status: 403 });
  }

  const { id } = await request.json();
  if (!id) {
    return Response.json({ error: "Missing application id" }, { status: 400 });
  }

  const { data: application, error: appError } = await supabaseAdmin
    .from("mentor_applications")
    .select("*")
    .eq("id", id)
    .single();

  if (appError || !application) {
    return Response.json({ error: "Application not found" }, { status: 404 });
  }

  if (application.status !== "approved") {
    return Response.json({ error: "Only approved applications can be re-invited." }, { status: 400 });
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
  const fullName = `${application.first_name} ${application.last_name}`;

    const { url: setupUrl, error: linkError } = await createSetupLink(supabaseAdmin, {
    email: application.email,
    siteUrl,
    type: "recovery",
  });
  if (linkError) {
    return Response.json({ error: linkError.message }, { status: 500 });
  }

  const html = renderEmail({
    siteUrl,
    preheader: "Set up your PeerVia mentor account.",
    heading: "Set up your mentor account.",
    greeting: `Hi ${escapeHtml(application.first_name || "there")},`,
    bodyHtml: paragraph(
      "Your PeerVia mentor application was approved. Click the button below to choose a password and activate your account."
    ),
    ctaLabel: "Set my password",
    ctaUrl: setupUrl,
  });

  const { error: sendError } = await resend.emails.send({
    from: "PeerVia <info@peervia.org>",
    to: application.email,
    subject: "Set up your PeerVia mentor account",
    html,
  });
  if (sendError) {
    return Response.json({ error: sendError.message }, { status: 500 });
  }

  // Also send the same link to the backup email (if there is one)
  let backupSentTo = null;
  const backup = (application.backup_email || "").trim();
  if (backup && backup.toLowerCase() !== application.email.toLowerCase()) {
    const { error: backupError } = await resend.emails.send({
      from: "PeerVia <info@peervia.org>",
      to: backup,
      subject: "Set up your PeerVia mentor account",
      html,
    });
    if (backupError) console.error("Backup invite failed:", backupError);
    else backupSentTo = backup;
  }

  return Response.json({ success: true, backupSentTo, hadBackup: !!backup });
}