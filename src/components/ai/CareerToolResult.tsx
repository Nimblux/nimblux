"use client";
import React, {useState} from "react";
import Link from "next/link";
import {Copy, Check} from "lucide-react";
import {careerFieldLabel,careerToolOutputText,isSafeCareerResource} from "@/lib/ai/tool-output";

function ResultValue({value, depth=0, field}: {value:unknown; depth?:number;field?:string}) {
  if (depth > 8 || value === null || value === undefined) return null;
  if (typeof value === "string" || typeof value === "number") {
    if (field === "resourceHref" && typeof value==="string" && isSafeCareerResource(value)) return <Link className="text-indigo-700 underline font-medium" href={value}>Browse matching opportunities →</Link>;
    return <p className="whitespace-pre-wrap break-words leading-relaxed">{String(value)}</p>;
  }
  if (Array.isArray(value)) {
    if (!value.length) return <p className="text-[#7E807B]">None listed.</p>;
    if (value.every(v=>typeof v==="string"||typeof v==="number")) return <ul className="list-disc pl-5 space-y-1.5">{value.map((v,i)=><li key={i} className="break-words">{String(v)}</li>)}</ul>;
    return <ol className="space-y-3">{value.map((v,i)=><li key={i} className="rounded-lg border border-slate-200/80 px-3 py-3"><ResultValue value={v} depth={depth+1} /></li>)}</ol>;
  }
  if (typeof value==="object") {
    return <dl className="space-y-3">{Object.entries(value).map(([k,v])=><div key={k}><dt className="font-semibold text-[#F5F1E8] mb-1">{careerFieldLabel(k)}</dt><dd className="text-[#A9AAA5]"><ResultValue value={v} depth={depth+1} field={k}/></dd></div>)}</dl>;
  }
  return null;
}
export default function CareerToolResult({result,provider,remaining,label}:{result:unknown;provider?:string;remaining?:number;label:string}) {
  const [copied,setCopied]=useState(false);
  const [copyError,setCopyError]=useState(false);
  return (
    <section aria-label={label + " result"} className="rounded-xl bg-[#111615] border border-indigo-200/70 p-4 space-y-3 text-sm">
      <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 pb-3">
        <div>
          <h3 className="font-semibold text-[#F5F1E8]">{label}</h3>
          <p className="text-xs text-[#A9AAA5]">{provider === "LOCAL_DETERMINISTIC" ? "Local career guidance" : "Live AI-generated draft"}{typeof remaining==="number" ? ` · ${remaining} runs left today` : ""}</p>
        </div>
        <button type="button" className="flex items-center gap-1.5 text-xs font-semibold rounded-lg border border-indigo-200 px-3 py-2 text-indigo-700" onClick={async()=>{try{await navigator.clipboard.writeText(careerToolOutputText(result));setCopied(true);setCopyError(false);}catch{setCopyError(true);}}}>{copied?<Check size={14}/>:<Copy size={14}/>} {copied?"Copied":"Copy"}</button>
      </div>
      {copyError && <p role="alert" className="text-xs text-rose-700">Clipboard unavailable. Select and copy the text below.</p>}
      <ResultValue value={result}/>
      <p className="text-xs text-[#7E807B]">Check facts, add your own verified examples, and edit the draft before using it.</p>
    </section>
  );
}
