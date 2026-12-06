"use client";

import React, { useState } from "react";
import { Plus, Trash2, ArrowUp, ArrowDown, Sparkles } from "lucide-react";
import {
  CustomFormField,
  CustomFormFieldType,
  CUSTOM_FORM_PRESETS,
} from "@/lib/custom-forms";

const FIELD_TYPES: Array<{ value: CustomFormFieldType; label: string }> = [
  { value: "TEXT", label: "Short Text" },
  { value: "TEXTAREA", label: "Long Paragraph" },
  { value: "SELECT", label: "Dropdown Choice" },
  { value: "MULTISELECT", label: "Multi-Select Checkboxes" },
  { value: "URL", label: "URL / Link" },
  { value: "NUMBER", label: "Number" },
  { value: "CHECKBOX", label: "Consent Checkbox" },
  { value: "FILE", label: "Document / Resume URL" },
];

export default function CustomFormBuilder({
  fields,
  onChange,
}: {
  fields: CustomFormField[];
  onChange: (next: CustomFormField[]) => void;
}) {
  const [newLabel, setNewLabel] = useState("");
  const [newType, setNewType] = useState<CustomFormFieldType>("TEXT");
  const [newRequired, setNewRequired] = useState(true);
  const [newOptions, setNewOptions] = useState("");

  const addField = () => {
    if (!newLabel.trim()) return;
    const id =
      newLabel
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "") +
      "_" +
      (fields.length + 1);

    const parsedOptions =
      newType === "SELECT" || newType === "MULTISELECT"
        ? newOptions
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined;

    onChange([
      ...fields,
      {
        id,
        label: newLabel.trim(),
        type: newType,
        required: newRequired,
        options: parsedOptions,
      },
    ]);
    setNewLabel("");
    setNewOptions("");
  };

  const removeField = (idx: number) => {
    onChange(fields.filter((_, i) => i !== idx));
  };

  const moveField = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= fields.length) return;
    const copy = [...fields];
    const [removed] = copy.splice(idx, 1);
    copy.splice(target, 0, removed);
    onChange(copy);
  };

  return (
    <div className="space-y-4 p-4 rounded-[16px] bg-[#0E1110] border border-white/[0.08]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-[#F5F1E8]">
            Custom Application Form Fields ({fields.length})
          </h4>
          <p className="text-[11px] text-[#A9AAA5]">
            Candidates submitting natively on NIMBLUX will complete these validated screening questions.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {CUSTOM_FORM_PRESETS.map((preset) => (
            <button
              key={preset.name}
              type="button"
              onClick={() => onChange(preset.fields)}
              className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-[#D8B77A]/10 hover:bg-[#D8B77A]/20 text-[#D8B77A] text-[11px] font-mono border border-[#D8B77A]/25"
            >
              <Sparkles className="w-3 h-3" />
              <span>Use Preset: {preset.name}</span>
            </button>
          ))}
        </div>
      </div>

      {fields.length > 0 && (
        <div className="space-y-2">
          {fields.map((f, idx) => (
            <div
              key={f.id}
              className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#111615] border border-white/[0.08] text-xs"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center space-x-2">
                  <span className="font-semibold text-[#F5F1E8] truncate">{f.label}</span>
                  <span className="px-1.5 py-0.5 rounded bg-white/[0.06] text-[10px] font-mono text-[#D8B77A]">
                    {f.type}
                  </span>
                  {f.required && (
                    <span className="text-[10px] font-mono text-rose-400">Required</span>
                  )}
                </div>
                {f.options && f.options.length > 0 && (
                  <div className="text-[10.5px] text-[#7E807B] mt-0.5 font-mono truncate">
                    Options: {f.options.join(", ")}
                  </div>
                )}
              </div>

              <div className="flex items-center space-x-1">
                <button
                  type="button"
                  onClick={() => moveField(idx, -1)}
                  className="p-1.5 text-[#A9AAA5] hover:text-[#F5F1E8]"
                  aria-label="Move field up"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveField(idx, 1)}
                  className="p-1.5 text-[#A9AAA5] hover:text-[#F5F1E8]"
                  aria-label="Move field down"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => removeField(idx)}
                  className="p-1.5 text-rose-400 hover:text-rose-300"
                  aria-label="Remove field"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-2 border-t border-white/[0.06]">
        <input
          type="text"
          value={newLabel}
          onChange={(e) => setNewLabel(e.target.value)}
          placeholder="Question label (e.g., Link your portfolio project)"
          className="sm:col-span-5 px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]"
        />
        <select
          value={newType}
          onChange={(e) => setNewType(e.target.value as CustomFormFieldType)}
          className="sm:col-span-3 px-2.5 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]"
        >
          {FIELD_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
        <label className="sm:col-span-2 flex items-center space-x-1.5 px-2 text-xs text-[#A9AAA5] cursor-pointer">
          <input
            type="checkbox"
            checked={newRequired}
            onChange={(e) => setNewRequired(e.target.checked)}
          />
          <span>Required</span>
        </label>
        <button
          type="button"
          onClick={addField}
          className="sm:col-span-2 inline-flex items-center justify-center space-x-1 px-3 py-2 rounded-lg bg-[#D8B77A] hover:bg-[#E7D5B2] text-[#090B0B] text-xs font-semibold"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add</span>
        </button>

        {(newType === "SELECT" || newType === "MULTISELECT") && (
          <input
            type="text"
            value={newOptions}
            onChange={(e) => setNewOptions(e.target.value)}
            placeholder="Comma-separated options (e.g., Remote, Hybrid, Onsite)"
            className="sm:col-span-12 px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]"
          />
        )}
      </div>
    </div>
  );
}
