// Practical local guidance. Benchmarks are illustrative, not employer requirements.
const ROLE_BENCHMARKS: Array<{pattern: RegExp; skills:string[]; label:string}> = [
  {pattern:/frontend|front-end|web design|ui developer/i,skills:["JavaScript","React","TypeScript","Accessibility","CSS","Testing"],label:"Frontend engineering"},
  {pattern:/backend|back-end|server|api engineer/i,skills:["Node.js","Python","SQL","REST APIs","Authentication","Testing","Docker"],label:"Backend engineering"},
  {pattern:/ai\b|\bml\b|machine learning|data scientist|deep learning/i,skills:["Python","SQL","Linear Algebra","PyTorch","Model Evaluation","Data Cleaning","Git"],label:"AI and data science"},
  {pattern:/data analyst|analytics|business intelligence/i,skills:["SQL","Excel","Python","Statistics","Data Visualization","Data Cleaning"],label:"Data analytics"},
  {pattern:/product manager|product management|founder|growth|strategy/i,skills:["User Research","Product Analytics","Communication","Prioritization","Experiment Design","Market Research"],label:"Product and strategy"},
  {pattern:/design|ux|user experience/i,skills:["User Research","Figma","Accessibility","Prototyping","Usability Testing","Design Systems"],label:"Product design"},
  {pattern:/security|cyber|infosec/i,skills:["Networking","Linux","Python","Threat Modeling","Authentication","Security Testing"],label:"Cybersecurity"},
  {pattern:/cloud|devops|site reliability|sre\b/i,skills:["Linux","Networking","Docker","CI/CD","Infrastructure as Code","Observability"],label:"Cloud and reliability"},
];
export function getCareerBenchmark(role: string): {skills:string[];label:string} {
  return ROLE_BENCHMARKS.find((item)=>item.pattern.test(role)) || {skills:["Data Structures","Git","SQL","REST APIs","Testing","Programming Fundamentals"],label:"Software engineering"};
}
export function localCareerAnswer(question:string, targetRole:string, skills:string[]): string {
  const skillText = skills.length ? skills.slice(0,5).join(", ") : "your verified profile skills";
  const q=question.toLowerCase();
  let steps: string[];
  if (/interview|\bstar\b|coding round|hr round/.test(q)) {
    steps=[
      "Choose one real project and prepare a two-minute explanation: problem, your contribution, trade-off and verified result.",
      "Practise three role-specific fundamentals and one debugging exercise. Explain assumptions before writing code.",
      "Use Interview Coach for practice questions, then write short STAR examples from your own experiences.",
    ];
  } else if (/resume|résumé|\bcv\b|ats|cover letter/.test(q)) {
    steps=["Use the résumé analyzer with selectable text and your target job description.", "Prioritize relevant evidence and verified achievements; keep skills actually used rather than keyword stuffing.", "Use the A4 résumé builder to review and export a clear, selectable PDF."];
  } else if (/hackathon|competition|team build/.test(q)) {
    steps=["Read the official event eligibility, deadline, theme and format.", "Select one real problem and plan a small working demo; divide roles by strengths.", "Prepare a short demo and test the end-to-end flow before submission."];
  } else if (/internship|job|opportunit|stipend|paid/.test(q)) {
    steps=["Match verified listings to your education year and the skills you actually have.", "Use Paid only and Remote only when appropriate; salary or stipend not stated is not guaranteed paid.", "Review official application details and save a shortlist with deadlines."];
  } else {
    steps=["Define a specific outcome for the next four weeks, with one portfolio project and one measurable learning milestone.", "Use Skill Gap and Roadmap to compare your current skills with an illustrative role benchmark.", "Review verified opportunities and adjust the plan based on employer or event requirements."];
  }
  return [`Local guidance for ${targetRole}, using ${skillText}. This is rule-based coaching, not a live AI answer.`,...steps.map((s,i)=>`${i+1}. ${s}`)].join("\n\n");
}
