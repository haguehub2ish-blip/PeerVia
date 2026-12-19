// Builds a set-up link that email scanners can't use up.
// It opens our own /mentor-account/accept page, which needs a button click.
export async function createSetupLink(supabaseAdmin, { email, siteUrl, type, userData }) {
  const { data, error } = await supabaseAdmin.auth.admin.generateLink({
    type,
    email,
    options:
      type === "invite"
        ? { data: userData, redirectTo: `${siteUrl}/mentor-account/set-password` }
        : { redirectTo: `${siteUrl}/mentor-account/set-password` },
  });
  const hashed = data?.properties?.hashed_token;
  if (error || !hashed) {
    return { error: error || new Error("Could not generate a set-up link") };
  }
  return {
    url: `${siteUrl}/mentor-account/accept?token_hash=${encodeURIComponent(hashed)}&type=${type}`,
    user: data.user,
  };
}