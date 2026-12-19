"use client";
import { useEffect, useState } from "react";

const DISMISS_KEY = "pv-install-dismissed";
const DISMISS_DAYS = 14;

function dismissedRecently() {
  try {
    const t = Number(localStorage.getItem(DISMISS_KEY));
    return t && Date.now() - t < DISMISS_DAYS * 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
}

// Asks mobile visitors to install PeerVia. Hidden once installed, and after "Not now" for 14 days.
export default function InstallPrompt() {
  const [mode, setMode] = useState(null); // "android" | "ios" | "ios-inapp"
  const [deferred, setDeferred] = useState(null);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone;
    if (standalone || dismissedRecently()) return;

    const ua = navigator.userAgent;
    const isIos =
      /iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const isAndroid = /Android/.test(ua);
    if (!isIos && !isAndroid) return;

    let timer;
    if (isIos) {
      // Instagram, Facebook and TikTok browsers can't add to the Home Screen
      const inApp = /Instagram|FBAN|FBAV|TikTok|LinkedInApp|Line\//.test(ua);
      timer = setTimeout(() => setMode(inApp ? "ios-inapp" : "ios"), 4000);
    }

    function onPrompt(e) {
      e.preventDefault();
      setDeferred(e);
      timer = setTimeout(() => setMode("android"), 4000);
    }
    function onInstalled() {
      setMode(null);
      try { localStorage.setItem(DISMISS_KEY, String(Date.now() + 365 * 24 * 60 * 60 * 1000)); } catch {}
    }
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  function dismiss() {
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch {}
    setMode(null);
  }

  async function install() {
    if (!deferred) return;
    deferred.prompt();
    await deferred.userChoice;
    setDeferred(null);
    setMode(null);
  }

  if (!mode) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 z-50 bg-surface border border-border rounded-lg shadow-lg p-4 sm:hidden">
      <div className="flex items-start gap-3">
        <img src="/icon-192.png" alt="" className="w-10 h-10 rounded-lg shrink-0" />
        <div className="flex-1">
          <p className="text-sm font-medium text-ink">Get the PeerVia app</p>
          {mode === "android" && (
            <p className="text-xs text-muted mt-0.5">
              Add PeerVia to your home screen and get notified about messages and answers.
            </p>
          )}
          {mode === "ios" && (
            <p className="text-xs text-muted mt-0.5">
              Tap the Share button, then <strong>Add to Home Screen</strong>, to get PeerVia as an app with notifications.
            </p>
          )}
          {mode === "ios-inapp" && (
            <p className="text-xs text-muted mt-0.5">
              To install PeerVia, open this page in <strong>Safari</strong> (tap the menu, then "Open in Browser"), then tap Share → <strong>Add to Home Screen</strong>.
            </p>
          )}
          <div className="flex gap-2 mt-3">
            {mode === "android" && (
              <button
                onClick={install}
                className="bg-ink text-white px-4 py-1.5 rounded-md text-sm font-semibold hover:opacity-90 transition"
              >
                Install
              </button>
            )}
            <button onClick={dismiss} className="text-sm text-muted px-3 py-1.5 hover:text-ink transition">
              {mode === "android" ? "Not now" : "Got it"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}