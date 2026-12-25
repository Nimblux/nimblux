import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";
import JSZip from "jszip";
import { careerFieldLabel,careerToolOutputText,isSafeCareerResource } from "../src/lib/ai/tool-output";
import { getCareerBenchmark, localCareerAnswer } from "../src/lib/ai/career-guidance";
import { analyzeResumeDetailed,extractTextFromUpload } from "../src/lib/ai/resume";

const mocks=vi.hoisted(()=>({flags:vi.fn(),matchLoad:vi.fn(),auth:vi.fn(),usage:vi.fn(),run:vi.fn()}));
vi.mock("@/lib/feature-flags",()=>({isFeatureEnabled:mocks.flags}));
vi.mock("@/lib/db-health",()=>({loadPublicWithResilience:mocks.matchLoad}));
vi.mock("@/lib/auth",()=>({requireAuth:mocks.auth,getCurrentUser:vi.fn()}));
vi.mock("@/lib/prisma",()=>({prisma:{}}));
vi.mock("@/lib/ai/provider",()=>({runIndependentAiTool:mocks.run}));
import {POST as rewrite} from "../src/app/api/ai/rewrite/route";
import {POST as match} from "../src/app/api/ai/match/route";
import {POST as tools} from "../src/app/api/ai/tools/route";
const request=(path:string,body:unknown)=>new NextRequest(`https://www.nimblux.in/api/ai/${path}`,{method:"POST",headers:{"Content-Type":"application/json","x-forwarded-for":"127.0.0.101"},body:JSON.stringify(body)});

describe("AI workspace routing, safety and local utility",()=>{
  it("never contacts a keyed external provider when the administrator disables it, and preserves original metrics",async()=>{
    vi.stubEnv("GEMINI_API_KEY","test-only-placeholder");
    mocks.flags.mockImplementation((key)=>Promise.resolve(key==="AI_CAREER_SUITE"));
    const fetchSpy=vi.spyOn(globalThis,"fetch").mockImplementation(async()=>{throw Error("must not call");});
    try {
      const response=await rewrite(request("rewrite",{sectionType:"project_bullet",text:"worked on API modules for 450 students and reduced failures by 12%."}));
      expect(response.status).toBe(200);
      const result=await response.json();
      expect(result.provider).toBe("LOCAL_DETERMINISTIC");
      expect(result.proposedText).toContain("450");
      expect(result.proposedText).toContain("12%");
      expect(result.preservedFactsCheck.safeToReview).toBe(true);
      expect(fetchSpy).not.toHaveBeenCalled();
    }finally{fetchSpy.mockRestore();vi.unstubAllEnvs();}
  });

  it("rejects invalid and oversized matcher inputs before candidate work",async()=>{
    for(const bad of [null,{paidOnly:"false"},{skills:{injected:"payload"}},{resumeText:"x".repeat(20001)},{deadline:"unknown"}]){
      const response=await match(request("match",bad));
      expect(response.status).toBe(400);
    }
    expect(mocks.matchLoad).not.toHaveBeenCalled();
  });

  it("rejects malformed tool requests and empty assistant questions before authentication and execution",async()=>{
    for(const bad of [null,{toolType:"UNKNOWN"},{toolType:"COVER_LETTER",targetRole:{role:"invalid"}},{toolType:"ASSISTANT",prompt:"  "},{toolType:"PROJECT_IDEAS",prompt:"x".repeat(4001)}]){
      expect((await tools(request("tools",bad))).status).toBe(400);
    }
    expect(mocks.auth).not.toHaveBeenCalled();
    expect(mocks.run).not.toHaveBeenCalled();
  });

  it("bounds compressed document extraction and direct text analysis", async()=>{
    const z=new JSZip();
    z.file("word/document.xml","<w:document>"+"x".repeat(2*1024*1024+100)+"</w:document>");
    const compressed=await z.generateAsync({type:"nodebuffer",compression:"DEFLATE"});
    expect(compressed.length).toBeLessThan(4*1024*1024);
    await expect(extractTextFromUpload(compressed,"very-large.docx")).rejects.toMatchObject({code:"FILE_TOO_LARGE"});
    expect(()=>analyzeResumeDetailed({rawText:"Education Python project ".repeat(2000)})).toThrow(/exceeds/);
  });

  it("provides readable copyable outputs and distinct role-specific local guidance",()=>{
    expect(careerFieldLabel("evaluationFocus")).toBe("What to demonstrate");
    const text=careerToolOutputText({draft:"A factual cover letter draft",recommendedActions:[{skill:"Testing",action:"Build a test suite"}]});
    expect(text).toContain("Editable draft:");
    expect(text).toContain("Build a test suite");
    expect(isSafeCareerResource("/opportunities?skills=React")).toBe(true);
    expect(isSafeCareerResource("https://untrusted.example")).toBe(false);
    expect(getCareerBenchmark("Data Analyst").skills).toContain("Excel");
    expect(getCareerBenchmark("Product Designer").skills).toContain("Figma");
    expect(localCareerAnswer("interview tips","Backend Engineer",["Python"])).toContain("STAR examples");
    expect(localCareerAnswer("paid internship","Backend Engineer",["Python"])).toContain("Paid only");
  });
});
