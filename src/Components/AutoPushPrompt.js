"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { pushSupported, enablePush } from "@/lib/pushClient";

function read(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

// Shown only inside the installed app, to signed-in users who haven't decided yet.
export default function AutoPushPrompt() {
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone;
    if (!standalone || !pushSupported()) return;

    async function check(session) {
      if (!session || read("pv-push-off")) return;
      if (Notification.permission === "granted") {
        // Already allowed: register this device quietly
        enablePush().catch(() => {});
      } else if (Notification.permission === "default" && !read("pv-push-dismissed")) {
        setShow(true);
      }
    }

    supabase.auth.getSession().then(({ data }) => check(data?.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => check(session));
    return () => sub?.subscription?.unsubscribe();
  }, []);

  if (!show) return null;

  async function turnOn() {
    setBusy(true);
    try {
      await enablePush();
    } catch {}
    setBusy(false);
    setShow(false);
  }

  function dismiss() {
    try { localStorage.setItem("pv-push-dismissed", "1"); } catch {}
    setShow(false);
  }

  return (
    <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:max-w-sm z-50 bg-surface border border-border rounded-lg shadow-lg p-4">
      <p className="text-sm font-medium text-ink">Turn on notifications?</p>
      <p className="text-xs text-muted mt-1">
        Get notified about messages, call requests and answers. You can change this any time in Settings.
      </p>
      <div className="flex gap-2 mt-3">
        <button
          onClick={turnOn}
          disabled={busy}
          className="bg-ink text-white px-4 py-1.5 rounded-md text-sm font-semibold hover:opacity-90 transition disabled:opacity-50"
        >
          {busy ? "..." : "Turn on"}
        </button>
        <button onClick={dismiss} className="text-sm text-muted px-3 py-1.5 hover:text-ink transition">
          Not now
        </button>
      </div>
    </div>
  );
}