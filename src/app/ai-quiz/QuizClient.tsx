"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { QUIZ_START, QUIZ_END, REGISTRATION_CLOSE } from "@/lib/ai-quiz";

type Question = { prompt: string; options: string[] };
type Status = { signedIn: boolean; registered?: boolean; now: number; endAt?: number; submitted?: boolean; score?: number; questions?: Question[] };
const button = "rounded-md bg-[#D8B77A] px-5 py-3 text-sm font-semibold text-[#111411] hover:bg-[#ead29c] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 disabled:opacity-60";

export default function QuizClient() {
  const [status, setStatus] = useState<Status | null>(null);
  const [clockOffset, setClockOffset] = useState(0);
  const [now, setNow] = useState<number | null>(null);
  const [answers, setAnswers] = useState<(number | null)[]>(Array(15).fill(null));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const key = status?.endAt ? "nimblux-ai-quiz-" + status.endAt : "";
  const refresh = useCallback(async () => {
    const res = await fetch("/api/ai-quiz", { cache: "no-store" });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    setClockOffset(data.now - Date.now());
    setNow(data.now);
    setStatus(data);
  }, []);

  useEffect(() => { refresh().catch(e => setError(e.message || "Could not load the quiz.")); }, [refresh]);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now() + clockOffset), 1000);
    return () => clearInterval(timer);
  }, [clockOffset]);
  useEffect(() => {
    if (!key) return;
    try {
      const v = JSON.parse(sessionStorage.getItem(key) ?? "null");
      if (Array.isArray(v) && v.length === 15) setAnswers(v);
    } catch {}
  }, [key]);
  const act = async (action: "register" | "start" | "submit") => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/ai-quiz", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...(action === "submit" ? { answers } : {}) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (action === "submit" && key) { try { sessionStorage.removeItem(key); } catch {} }
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally { setBusy(false); }
  };

  const remaining = status?.endAt && now ? Math.max(0, Math.ceil((status.endAt - now) / 1000)) : null;
  const playing = !!status?.questions && !status.submitted && (remaining ?? 0) > 0;
  const finished = now !== null && now >= QUIZ_END;

  return (
    <main className="mx-auto max-w-3xl px-5 pb-24 pt-12 text-[#F5F1E8] sm:pt-16" id="main-content">
      <p className="mb-2 text-sm font-medium tracking-wide text-[#D8B77A]">NIMBLUX · FREE ONLINE QUIZ</p>
      <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">AI Quiz: From Prompts to Predictions</h1>
      <p className="mt-4 text-base leading-relaxed text-[#B6BAB2]">Test what you know about everyday AI, machine learning, prompting and responsible AI. No coding or prior experience required.</p>
      <dl className="my-8 grid gap-4 rounded-xl border border-white/10 bg-[#121715] p-5 sm:grid-cols-2">
        <div><dt className="text-sm text-[#B6BAB2]">Registration closes</dt><dd>1 January 2027, 11:59 PM IST</dd></div>
        <div><dt className="text-sm text-[#B6BAB2]">Quiz window</dt><dd>3 January 2027, 6–9 PM IST</dd></div>
        <div><dt className="text-sm text-[#B6BAB2]">Format</dt><dd>Solo · 15 questions · 15 minutes</dd></div>
        <div><dt className="text-sm text-[#B6BAB2]">Entry</dt><dd>Free · one attempt · no cash prize</dd></div>
      </dl>
      {error && <p role="alert" className="my-4 text-rose-300">{error}</p>}
      {!status && !error && <p role="status">Loading registration status…</p>}
      {status && now !== null && <>
        {finished && <div className="space-y-4">
          <p role="status">{typeof status.score === "number" ? "Your score: " + status.score + "/15." : "The quiz has closed."}</p>
          {!status.signedIn && <Link className={button} href="/login?redirect=%2Fai-quiz">Sign in to see your score</Link>}
          {status.signedIn && status.submitted && typeof status.score !== "number" && <button className={button} onClick={() => refresh().catch(e => setError(e.message))}>Load my score</button>}
        </div>}
        {!finished && !status.signedIn && (now < REGISTRATION_CLOSE
          ? <Link className={button} href="/login?redirect=%2Fai-quiz">Sign in to register</Link>
          : <Link className={button} href="/login?redirect=%2Fai-quiz">Sign in to access your registration</Link>)}
        {!finished && status.signedIn && !status.registered && (now < REGISTRATION_CLOSE
          ? <button className={button} disabled={busy} onClick={() => act("register")}>Register free</button>
          : <p>Registration has closed.</p>)}
        {!finished && status.registered && !playing && <>
          {status.submitted ? <p role="status">Quiz submitted. Your score will appear after 9 PM IST.</p>
            : now < QUIZ_START ? <p role="status">You’re registered. Come back here on 3 January at 6 PM IST.</p>
            : status.endAt ? <p>Your attempt has ended.</p>
            : <button className={button} disabled={busy} onClick={() => act("start")}>Start my attempt</button>}
        </>}
      </>}
      {!playing && <p className="mt-5 text-sm text-[#B6BAB2]">No outside help, search engines, or AI assistants during the quiz. Start by 8:45 PM IST for the full 15 minutes. Submit before your timer ends.</p>}
      {playing && status?.questions && (
        <form className="space-y-6" onSubmit={e => { e.preventDefault(); void act("submit"); }}>
          <div className="sticky top-20 rounded-md bg-[#121715] p-3 text-sm font-semibold text-[#D8B77A]" aria-label="Time remaining">
            {Math.floor((remaining ?? 0) / 60)}:{String((remaining ?? 0) % 60).padStart(2, "0")} left
          </div>
          {status.questions.map((item, i) => (
            <fieldset key={i} className="space-y-2 rounded-lg border border-white/10 px-4 pb-4">
              <legend className="px-2 font-medium">{i + 1}. {item.prompt}</legend>
              {item.options.map((choice, c) => (
                <label key={c} className="flex cursor-pointer items-start gap-3 rounded-md p-2 hover:bg-white/5">
                  <input className="mt-1 accent-[#D8B77A]" type="radio" name={"question-" + i} checked={answers[i] === c} onChange={() => {
                    const next = [...answers]; next[i] = c; setAnswers(next);
                    try { if (key) sessionStorage.setItem(key, JSON.stringify(next)); } catch {}
                  }} />
                  {choice}
                </label>
              ))}
            </fieldset>
          ))}
          <button type="submit" className={button} disabled={busy}>Submit final answers</button>
        </form>
      )}
    </main>
  );
}
