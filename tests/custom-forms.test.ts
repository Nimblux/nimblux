import { describe, it, expect } from "vitest";
import { parseCustomFormSchema, validateCustomFormAnswers } from "../src/lib/custom-forms";

describe("Organizer Custom Application Form Schema & Validation", () => {
  const rawSchema = JSON.stringify([
    { id: "github_url", label: "GitHub URL", type: "URL", required: true },
    { id: "weeks", label: "Availability Weeks", type: "NUMBER", required: true, min: 4, max: 24 },
    { id: "tracks", label: "Preferred Tracks", type: "MULTISELECT", required: true, options: ["AI", "Backend", "Systems"] },
    { id: "agree", label: "Terms Consent", type: "CHECKBOX", required: true },
    { id: "resume_file", label: "Resume Link", type: "FILE", required: false },
  ]);

  it("parses JSON custom form descriptors safely", () => {
    const fields = parseCustomFormSchema(rawSchema);
    expect(fields).toHaveLength(5);
    expect(fields[0].type).toBe("URL");
    expect(fields[2].options).toEqual(["AI", "Backend", "Systems"]);
  });

  it("accepts valid form answers and sanitizes URLs and arrays", () => {
    const fields = parseCustomFormSchema(rawSchema);
    const res = validateCustomFormAnswers(fields, {
      github_url: "https://github.com/student/project",
      weeks: "12",
      tracks: ["AI", "Backend"],
      agree: true,
      resume_file: "https://res.cloudinary.com/demo/raw/upload/cv.pdf",
    });
    expect(res.valid).toBe(true);
    expect(res.errors).toEqual({});
    expect(res.sanitized.weeks).toBe(12);
    expect(res.sanitized.tracks).toEqual(["AI", "Backend"]);
  });

  it("rejects javascript: URLs, out-of-range numbers, and unconfirmed checkboxes", () => {
    const fields = parseCustomFormSchema(rawSchema);
    const res = validateCustomFormAnswers(fields, {
      github_url: "javascript:alert(1)",
      weeks: "2",
      tracks: ["InvalidOption"],
      agree: false,
      resume_file: "data:text/html,<script>1</script>",
    });
    expect(res.valid).toBe(false);
    expect(res.errors.github_url).toBeDefined();
    expect(res.errors.weeks).toBeDefined();
    expect(res.errors.tracks).toBeDefined();
    expect(res.errors.agree).toBeDefined();
    expect(res.errors.resume_file).toBeDefined();
  });
});
