const labels: Record<string, string> = {
  draft: "Editable draft", highlightedSkills: "Skills to highlight", truthfulnessReminder: "Review before submitting",
  targetRole: "Target role", coveredSkills: "Skills in your profile", missingSkills: "Skills to develop",
  recommendedActions: "Next actions", timeframeWeeks:"Duration (weeks)", phases: "Roadmap",
  questions: "Practice questions", evaluationFocus: "What to demonstrate", ideas: "Project ideas",
  deliverables: "Deliverables", checklist: "Preparation checklist", suggestedTeamRoles: "Suggested team roles",
  structuredOutline: "Answer outline", resourceHref: "Related opportunities",
  recommendedSections: "Sections to include", bulletTemplates: "Bullet templates",
};
export function careerFieldLabel(key: string): string {
  return labels[key] || key.replace(/([A-Z])/g," $1").replace(/^./,(c)=>c.toUpperCase());
}
export function careerToolOutputText(value: unknown, depth=0): string {
  if (depth > 8 || value == null) return "";
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (Array.isArray(value)) return value.map((v,i)=>`${i+1}. ${careerToolOutputText(v,depth+1)}`).join("\n");
  if (typeof value === "object") {
    return Object.entries(value).map(([key,val])=>`${careerFieldLabel(key)}:\n${careerToolOutputText(val,depth+1) || "None listed"}`).join("\n\n");
  }
  return "";
}
export function isSafeCareerResource(value: string): boolean {
  return value.startsWith("/opportunities?") && !/[\x00-\x20]/.test(value);
}
