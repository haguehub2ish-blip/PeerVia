"use client";
import { useEffect, useState } from "react";
import { pushSupported, isPushEnabledOnThisDevice, enablePush, disablePush } from "@/lib/pushClient";

const STUDENT_TYPES = [
  { key: "ownAnswers", label: "A mentor answers my question" },
  { key: "mentorReplies", label: "A mentor replies to my message" },
  { key: "matchingAnswers", label: "New answers matching my preferences" },
];
const MENTOR_TYPES = [
  { key: "newMessages", label: "A student sends me a message" },
  { key: "callRequests", label: "I get a new call request" },
  { key: "communityQuestions", label: "A new community question matches my field" },
];

export default function PushSettings({ isMentor, prefs, onChange }) {
  const [supported, setSupported] = useState(true);
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [isIos, setIsIos] = useState(false);

  useEffect(() => {
    setIsIos(/iPad|iPhone|iPod/.test(navigator.userAgent));
    setSupported(pushSupported());
    isPushEnabledOnThisDevice().then(setEnabled).catch(() => {});
  }, []);

  async function toggleDevice() {
    setBusy(true);
    setError("");
    try {
      if (enabled) {
        await disablePush();
        setEnabled(false);
      } else {
        await enablePush();
        setEnabled(true);
      }
    } catch (e) {
      setError(e.message || "Something went wrong.");
    }
    setBusy(false);
  }

  const types = isMentor ? MENTOR_TYPES : STUDENT_TYPES;

  return (
    <div className="mb-8">
      <p className="text-xs font-semibold text-muted uppercase tracking-wide mb-3">
        Push notifications
      </p>
      <div className="border border-border rounded-lg bg-surface shadow-sm divide-y divide-border">
        <div className="flex items-center justify-between px-5 py-4 gap-4">
          <div>
            <p className="text-sm font-medium text-ink">Notifications on this device</p>
            <p className="text-xs text-muted mt-0.5">
              {supported
                ? "Get a notification on your phone or computer, in addition to email."
                : isIos
                ? "On iPhone, first tap Share → Add to Home Screen, then open PeerVia from your Home Screen and come back here."
                : "This browser doesn't support push notifications."}
            </p>
            {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
          </div>
          {supported && (
            <button
              type="button"
              onClick={toggleDevice}
              disabled={busy}
              className="shrink-0 border border-border text-ink px-4 py-1.5 rounded-md text-sm font-semibold hover:border-primary hover:text-primary transition disabled:opacity-50"
            >
              {busy ? "..." : enabled ? "Turn off" : "Turn on"}
            </button>
          )}
        </div>

        {supported &&
          enabled &&
          types.map((t) => (
            <label key={t.key} className="flex items-center justify-between px-5 py-3 cursor-pointer">
              <span className="text-sm text-ink">{t.label}</span>
              <input
                type="checkbox"
                checked={prefs?.[t.key] !== false}
                onChange={(e) => onChange({ ...prefs, [t.key]: e.target.checked })}
                className="w-4 h-4 accent-primary shrink-0 ml-4"
              />
            </label>
          ))}
      </div>
    </div>
  );
}