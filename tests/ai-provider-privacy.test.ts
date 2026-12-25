import {describe,expect,it,vi} from "vitest";
const stubs=vi.hoisted(()=>({count:vi.fn(async()=>0),create:vi.fn(async()=>null),flag:vi.fn(async()=>true)}));
vi.mock("@/lib/prisma",()=>({prisma:{aiUsageLog:{count:stubs.count,create:stubs.create}}}));
vi.mock("@/lib/feature-flags",()=>({isFeatureEnabled:stubs.flag}));
import {runIndependentAiTool} from "../src/lib/ai/provider";
describe("Assistant external privacy",()=>{
  it("defaults to local and refuses sending personal-looking inputs even with opt-in",async()=>{
    vi.stubEnv("GEMINI_API_KEY","test-only-local-placeholder");
    const spy=vi.spyOn(globalThis,"fetch").mockImplementation(async()=>new Response(JSON.stringify({candidates:[{content:{parts:[{text:"Live answer"}]}}]}),{status:200}));
    try {
      const base={userId:"synthetic-user",toolType:"ASSISTANT" as const,targetRole:"private role",profile:{skills:"Private Profile Skills"}};
      for(const prompt of ["Contact student@example.edu","My name is Example Student","Aadhaar 1234","Education, experience and skills: private CV"]){
        const local=await runIndependentAiTool({...base,prompt,allowExternal:true});
        expect(local.provider).toBe("LOCAL_DETERMINISTIC");
      }
      expect((await runIndependentAiTool({...base,prompt:"How to prepare for interviews?"})).provider).toBe("LOCAL_DETERMINISTIC");
      expect(spy).not.toHaveBeenCalled();
      const optedIn=await runIndependentAiTool({...base,prompt:"How to prepare for interviews?",allowExternal:true});
      expect(optedIn.provider).toBe("GEMINI_API");
      const body=String(spy.mock.calls[0][1]?.body);
      expect(body).toContain("How to prepare for interviews?");
      expect(body).not.toContain("Private Profile Skills");
      expect(body).not.toContain("private role");
      expect(body).not.toContain("synthetic-user");
    }finally{spy.mockRestore();vi.unstubAllEnvs();}
  });
});
