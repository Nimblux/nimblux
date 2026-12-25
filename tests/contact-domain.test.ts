import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { NextRequest } from "next/server";
import { PUBLIC_CONTACT_EMAIL } from "@/lib/site-origin";

const { sendRawEmail } = vi.hoisted(()=>({sendRawEmail:vi.fn()}));
vi.mock("@/lib/email",()=>({sendRawEmail}));
import { POST } from "@/app/api/contact/route";

describe("Official .in contact address",()=>{
  it("uses the new contact inbox without removing legacy SMTP authentication configuration",()=>{
    expect(PUBLIC_CONTACT_EMAIL).toBe("admin@nimblux.in");
    for(const path of ["contact","privacy","terms"]) {
      const content=readFileSync(new URL(`../src/app/${path}/page.tsx`,import.meta.url),"utf8");
      expect(content).toContain("PUBLIC_CONTACT_EMAIL");
      expect(content).not.toContain("@nimblux.xyz");
    }
  });
  it("sends submitted inquiries to the new inbox only",async()=>{
    sendRawEmail.mockResolvedValueOnce({success:true,messageId:"mock-delivery"});
    const request=new NextRequest("http://localhost/api/contact",{method:"POST",headers:{"content-type":"application/json","x-forwarded-for":"192.0.2.10"},body:JSON.stringify({name:"Test visitor",email:"visitor@example.invalid",subject:"Question",message:"Test message"})});
    const result=await POST(request);
    expect(result.status).toBe(200);
    expect(sendRawEmail).toHaveBeenLastCalledWith(expect.objectContaining({to:PUBLIC_CONTACT_EMAIL}));
  });
  it("does not falsely report delivery when SMTP fails",async()=>{
    sendRawEmail.mockResolvedValueOnce({success:false,error:"internal test failure"});
    const request=new NextRequest("http://localhost/api/contact",{method:"POST",headers:{"content-type":"application/json","x-forwarded-for":"192.0.2.11"},body:JSON.stringify({name:"Test visitor",email:"visitor@example.invalid",message:"Test message"})});
    const result=await POST(request);
    expect(result.status).toBe(503);
    const payload=await result.json();
    expect(payload.error).toContain(PUBLIC_CONTACT_EMAIL);
    expect(payload.error).not.toContain("internal test failure");
  });
});
