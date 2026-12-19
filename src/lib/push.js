import * as webpush from "web-push";
import { createClient } from "@supabase/supabase-js";

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

let configured = false;
function configure() {
  if (configured) return true;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:info@peervia.org", pub, priv);
  configured = true;
  return true;
}

/**
 * Sends a push notification to every device a user has enabled.
 * category: the setting that controls it (the user can switch it off in Settings).
 * knownUser: pass the Supabase user object if you already have it, to save a lookup.
 * Never throws: a failed push must not break the email or the request.
 */
export async function sendPush(userId, category, { title, body, url, tag }, knownUser) {
  try {
    if (!userId || !configure()) return;

    let user = knownUser;
    if (!user) {
      const { data } = await supabaseAdmin.auth.admin.getUserById(userId);
      user = data?.user;
    }
    if (user?.user_metadata?.pushPreferences?.[category] === false) return;

    const { data: subs } = await supabaseAdmin
      .from("push_subscriptions")
      .select("endpoint, p256dh, auth")
      .eq("user_id", userId);
    if (!subs || subs.length === 0) return;

    const payload = JSON.stringify({
      title,
      body: String(body || "").slice(0, 140),
      url: url || "/",
      tag,
    });

    await Promise.all(
      subs.map(async (s) => {
        try {
          await webpush.sendNotification(
            { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            payload,
            { TTL: 60 * 60 * 24 }
          );
        } catch (err) {
          // Device unsubscribed or expired: clean it up
          if (err.statusCode === 404 || err.statusCode === 410) {
            await supabaseAdmin.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
          }
        }
      })
    );
  } catch (err) {
    console.error("Push failed:", err);
  }
}