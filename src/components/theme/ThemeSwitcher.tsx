"use client";

import React from "react";
import { Moon, Sun, Monitor } from "lucide-react";
import { useTheme, ThemePreference } from "./ThemeProvider";

export default function ThemeSwitcher({ compact = false }: { compact?: boolean }) {
  const { preference, resolvedTheme, setPreference } = useTheme();

  if (compact) {
    const nextPref: ThemePreference =
      preference === "dark" ? "light" : preference === "light" ? "system" : "dark";
    const Icon = preference === "system" ? Monitor : resolvedTheme === "dark" ? Moon : Sun;
    const label =
      preference === "system"
        ? "Theme: System (click to switch to Dark)"
        : preference === "dark"
        ? "Theme: Dark (click to switch to Light)"
        : "Theme: Light (click to switch to System)";

    return (
      <button
        type="button"
        onClick={() => setPreference(nextPref)}
        title={label}
        aria-label={label}
        className="p-2 rounded-[8px] border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.08] text-[#A9AAA5] hover:text-[#F5F1E8] transition-colors"
      >
        <Icon className="w-4 h-4" />
      </button>
    );
  }

  const options: Array<{ key: ThemePreference; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { key: "light", label: "Light", icon: Sun },
    { key: "dark", label: "Dark", icon: Moon },
    { key: "system", label: "System", icon: Monitor },
  ];

  return (
    <div
      role="group"
      aria-label="Color theme"
      className="inline-flex items-center p-1 rounded-[10px] bg-black/20 border border-white/[0.08]"
    >
      {options.map(({ key, label, icon: Icon }) => {
        const active = preference === key;
        return (
          <button
            key={key}
            type="button"
            onClick={() => setPreference(key)}
            aria-pressed={active}
            className={`inline-flex items-center space-x-1.5 px-2.5 py-1.5 rounded-[7px] text-xs font-medium transition-all ${
              active
                ? "bg-[#D8B77A] text-[#090B0B] shadow-sm font-semibold"
                : "text-[#A9AAA5] hover:text-[#F5F1E8]"
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}
