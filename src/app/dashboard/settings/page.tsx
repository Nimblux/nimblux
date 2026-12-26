"use client";

import React, { useEffect, useState } from "react";
import ThemeSwitcher from "@/components/theme/ThemeSwitcher";
import { ShieldCheck, Download, Bell, Sparkles, Save, CheckCircle2 } from "lucide-react";

export default function StudentSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [prefs, setPrefs] = useState({
    digestFrequency: "WEEKLY",
    emailNotifications: true,
    deadlineReminders: true,
    aiConsent: true,
    resumeStorageConsent: true,
    passportPublic: false,
  });

  useEffect(() => {
    fetch("/api/users/profile")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.user) {
          setPrefs({
            digestFrequency: d.user.digestFrequency || "WEEKLY",
            emailNotifications: d.user.emailNotifications ?? true,
            deadlineReminders: d.user.deadlineReminders ?? true,
            aiConsent: d.user.aiConsent ?? true,
            resumeStorageConsent: d.user.resumeStorageConsent ?? true,
            passportPublic: Boolean(d.user.passportPublic),
          });
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setSavedMsg("");
    try {
      const res = await fetch("/api/users/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(prefs),
      });
      if (res.ok) {
        setSavedMsg("Settings & privacy preferences saved.");
        setTimeout(() => setSavedMsg(""), 3500);
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[40vh] flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-bronze-400 border-t-transparent animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="pb-4 border-b border-white/[0.08]">
        <h2 className="text-2xl font-semibold text-[#F5F1E8]">Settings, Theme &amp; Data Privacy</h2>
        <p className="text-xs text-[#A9AAA5] mt-1">
          Control how NIMBLUX sends alerts, handles your private resumes &amp; AI features, and exports your data.
        </p>
      </div>

      {savedMsg && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center space-x-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{savedMsg}</span>
        </div>
      )}

      {/* Appearance */}
      <div className="p-6 rounded-[16px] bg-[#111615] border border-white/[0.08] space-y-3">
        <h3 className="text-base font-semibold text-[#F5F1E8]">Appearance &amp; Theme</h3>
        <p className="text-xs text-[#A9AAA5]">
          Choose Light mode, Dark mode, or follow your operating system preference automatically.
        </p>
        <ThemeSwitcher />
      </div>

      {/* Notifications */}
      <div className="p-6 rounded-[16px] bg-[#111615] border border-white/[0.08] space-y-4">
        <div className="flex items-center space-x-2">
          <Bell className="w-4 h-4 text-[#D8B77A]" />
          <h3 className="text-base font-semibold text-[#F5F1E8]">Notifications &amp; Digests</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-mono text-[#A9AAA5] block mb-1.5">Opportunity Digest Frequency</label>
            <select
              value={prefs.digestFrequency}
              onChange={(e) => setPrefs({ ...prefs, digestFrequency: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]"
            >
              <option value="DAILY">Daily Curated Digest</option>
              <option value="WEEKLY">Weekly Roundup</option>
              <option value="NONE">Paused / None</option>
            </select>
          </div>
        </div>

        <label className="flex items-start space-x-3 p-3 rounded-xl bg-[#090B0B] border border-white/[0.08] cursor-pointer">
          <input
            type="checkbox"
            checked={prefs.emailNotifications}
            onChange={(e) => setPrefs({ ...prefs, emailNotifications: e.target.checked })}
            className="mt-0.5"
          />
          <div>
            <div className="text-xs font-semibold text-[#F5F1E8]">Transactional &amp; Application Emails</div>
            <div className="text-[11px] text-[#7E807B]">Receive application status updates, event confirmations, and certificates.</div>
          </div>
        </label>

        <label className="flex items-start space-x-3 p-3 rounded-xl bg-[#090B0B] border border-white/[0.08] cursor-pointer">
          <input
            type="checkbox"
            checked={prefs.deadlineReminders}
            onChange={(e) => setPrefs({ ...prefs, deadlineReminders: e.target.checked })}
            className="mt-0.5"
          />
          <div>
            <div className="text-xs font-semibold text-[#F5F1E8]">Deadline Alert Notifications</div>
            <div className="text-[11px] text-[#7E807B]">Remind me before bookmarked deadlines close.</div>
          </div>
        </label>
      </div>

      {/* AI & Resume Privacy */}
      <div className="p-6 rounded-[16px] bg-[#111615] border border-white/[0.08] space-y-4">
        <div className="flex items-center space-x-2">
          <Sparkles className="w-4 h-4 text-[#D8B77A]" />
          <h3 className="text-base font-semibold text-[#F5F1E8]">AI &amp; Resume Storage Controls</h3>
        </div>
        <p className="text-xs text-[#A9AAA5]">
          All AI tools operate strictly within NIMBLUX. Your resumes remain private by default and are never shared with external platforms.
        </p>

        <label className="flex items-start space-x-3 p-3 rounded-xl bg-[#090B0B] border border-white/[0.08] cursor-pointer">
          <input
            type="checkbox"
            checked={prefs.aiConsent}
            onChange={(e) => setPrefs({ ...prefs, aiConsent: e.target.checked })}
            className="mt-0.5"
          />
          <div>
            <div className="text-xs font-semibold text-[#F5F1E8]">Enable Independent NIMBLUX AI Assistance</div>
            <div className="text-[11px] text-[#7E807B]">Allow NIMBLUX AI tools to analyze your saved profile &amp; resume (with personal identifiers stripped).</div>
          </div>
        </label>

        <label className="flex items-start space-x-3 p-3 rounded-xl bg-[#090B0B] border border-white/[0.08] cursor-pointer">
          <input
            type="checkbox"
            checked={prefs.resumeStorageConsent}
            onChange={(e) => setPrefs({ ...prefs, resumeStorageConsent: e.target.checked })}
            className="mt-0.5"
          />
          <div>
            <div className="text-xs font-semibold text-[#F5F1E8]">Private Resume Vault Storage</div>
            <div className="text-[11px] text-[#7E807B]">Store uploaded resume text privately for resume reviews &amp; one-click native applications.</div>
          </div>
        </label>

        <label className="flex items-start space-x-3 p-3 rounded-xl bg-[#090B0B] border border-white/[0.08] cursor-pointer">
          <input
            type="checkbox"
            checked={prefs.passportPublic}
            onChange={(e) => setPrefs({ ...prefs, passportPublic: e.target.checked })}
            className="mt-0.5"
          />
          <div>
            <div className="text-xs font-semibold text-[#F5F1E8]">Public Builder Passport</div>
            <div className="text-[11px] text-[#7E807B]">Allow employers and organizers to inspect your verified NIMBLUX certificates at your passport URL.</div>
          </div>
        </label>
      </div>

      {/* Data Export & Actions */}
      <div className="p-6 rounded-[16px] bg-[#111615] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center space-x-2 text-sm font-semibold text-[#F5F1E8]">
            <ShieldCheck className="w-4 h-4 text-[#8FA58E]" />
            <span>Export Your NIMBLUX Data (JSON)</span>
          </div>
          <p className="text-xs text-[#A9AAA5]">
            Download your profile, applications, certificates, bookmarks, and point ledger anytime.
          </p>
        </div>

        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- API response requires native browser navigation */}
        <a
          href="/api/users/export"
          className="inline-flex items-center space-x-2 px-4 py-2 rounded-lg bg-[#090B0B] border border-white/[0.12] hover:border-[#D8B77A]/50 text-xs font-semibold text-[#F5F1E8]"
        >
          <Download className="w-3.5 h-3.5 text-[#D8B77A]" />
          <span>Download JSON Archive</span>
        </a>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center space-x-2 px-6 py-2.5 rounded-[10px] bg-[#D8B77A] hover:bg-[#E7D5B2] text-[#090B0B] text-xs font-semibold disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? "Saving..." : "Save Settings"}</span>
        </button>
      </div>
    </div>
  );
}
