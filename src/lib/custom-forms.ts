import { isSafeUrl } from "./url-safety";

export type CustomFormFieldType =
  | "TEXT"
  | "TEXTAREA"
  | "SELECT"
  | "MULTISELECT"
  | "URL"
  | "NUMBER"
  | "CHECKBOX"
  | "FILE";

export interface CustomFormField {
  id: string;
  label: string;
  type: CustomFormFieldType;
  required: boolean;
  placeholder?: string;
  helpText?: string;
  options?: string[];
  min?: number;
  max?: number;
}

export const CUSTOM_FORM_PRESETS: Array<{ name: string; category: string; fields: CustomFormField[] }> = [
  {
    name: "Engineering Internship Screen",
    category: "internships",
    fields: [
      { id: "github_best_repo", label: "Strongest GitHub Project Link", type: "URL", required: true, placeholder: "https://github.com/..." },
      { id: "availability_weeks", label: "Available Duration (weeks)", type: "NUMBER", required: true, min: 4, max: 52 },
      { id: "work_mode_pref", label: "Preferred Arrangement", type: "SELECT", required: true, options: ["Remote", "Hybrid", "On-site"] },
      { id: "why_role", label: "Why does this role align with your work?", type: "TEXTAREA", required: true, placeholder: "Share specific projects or engineering trade-offs you worked on..." },
    ],
  },
  {
    name: "Scholarship Statement & Aid",
    category: "scholarships",
    fields: [
      { id: "cgpa_percentage", label: "Current CGPA or Percentage", type: "TEXT", required: true, placeholder: "e.g., 8.7 / 10" },
      { id: "statement_purpose", label: "Statement of Purpose", type: "TEXTAREA", required: true },
      { id: "transcript_link", label: "Academic Transcript URL (optional)", type: "URL", required: false },
      { id: "confirm_authentic", label: "I confirm all academic details submitted are accurate", type: "CHECKBOX", required: true },
    ],
  },
];

export function parseCustomFormSchema(raw?: string | null): CustomFormField[] {
  if (!raw || typeof raw !== "string") return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const allowedTypes = new Set<CustomFormFieldType>([
      "TEXT",
      "TEXTAREA",
      "SELECT",
      "MULTISELECT",
      "URL",
      "NUMBER",
      "CHECKBOX",
      "FILE",
    ]);
    return parsed
      .filter((item) => item && typeof item.label === "string" && item.label.trim())
      .map((item, idx) => ({
        id:
          typeof item.id === "string" && item.id.trim()
            ? item.id.trim().replace(/[^a-zA-Z0-9_-]/g, "_")
            : `field_${idx + 1}`,
        label: item.label.trim().slice(0, 140),
        type: allowedTypes.has(item.type) ? item.type : "TEXT",
        required: Boolean(item.required),
        placeholder: typeof item.placeholder === "string" ? item.placeholder.slice(0, 200) : undefined,
        helpText: typeof item.helpText === "string" ? item.helpText.slice(0, 300) : undefined,
        options: Array.isArray(item.options)
          ? item.options.map((o: unknown) => String(o).trim()).filter(Boolean).slice(0, 30)
          : undefined,
        min: typeof item.min === "number" ? item.min : undefined,
        max: typeof item.max === "number" ? item.max : undefined,
      }));
  } catch {
    return [];
  }
}

export function validateCustomFormAnswers(
  fields: CustomFormField[],
  answers: Record<string, unknown> | null | undefined
): { valid: boolean; errors: Record<string, string>; sanitized: Record<string, unknown> } {
  const input = answers && typeof answers === "object" ? answers : {};
  const errors: Record<string, string> = {};
  const sanitized: Record<string, unknown> = {};

  for (const field of fields) {
    const val = input[field.id];

    if (field.type === "CHECKBOX") {
      const checked = Boolean(val);
      if (field.required && !checked) {
        errors[field.id] = `${field.label} must be confirmed.`;
      }
      sanitized[field.id] = checked;
      continue;
    }

    if (field.type === "MULTISELECT") {
      const arr = Array.isArray(val) ? val.map((x) => String(x).trim()).filter(Boolean) : [];
      if (field.required && arr.length === 0) {
        errors[field.id] = `${field.label} requires at least one selection.`;
      } else if (field.options && field.options.length > 0 && arr.some((x) => !field.options!.includes(x))) {
        errors[field.id] = `Invalid option selected for ${field.label}.`;
      }
      sanitized[field.id] = arr;
      continue;
    }

    const strVal = val === undefined || val === null ? "" : String(val).trim();
    if (!strVal) {
      if (field.required) {
        errors[field.id] = `${field.label} is required.`;
      } else {
        sanitized[field.id] = "";
      }
      continue;
    }

    if (field.type === "NUMBER") {
      const num = Number(strVal);
      if (!Number.isFinite(num)) {
        errors[field.id] = `${field.label} must be a valid number.`;
      } else {
        if (field.min !== undefined && num < field.min) {
          errors[field.id] = `${field.label} must be at least ${field.min}.`;
        }
        if (field.max !== undefined && num > field.max) {
          errors[field.id] = `${field.label} must be at most ${field.max}.`;
        }
      }
      sanitized[field.id] = num;
      continue;
    }

    if (field.type === "URL" || field.type === "FILE") {
      if (!isSafeUrl(strVal)) {
        errors[field.id] = `${field.label} must be a valid http(s):// or / URL.`;
      }
      sanitized[field.id] = strVal;
      continue;
    }

    if (field.type === "SELECT" && field.options && field.options.length > 0 && !field.options.includes(strVal)) {
      errors[field.id] = `Please choose a valid option for ${field.label}.`;
    }

    sanitized[field.id] = strVal.slice(0, 4000);
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    sanitized,
  };
}
