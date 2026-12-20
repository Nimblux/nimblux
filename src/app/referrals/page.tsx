"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Gift, Copy, Check, Award, ArrowRight } from "lucide-react";

export default function ReferralsPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [unauthorized, setUnauthorized] = useState(false);
  const [copied, setCopied] = useState(false);
  const [claimCode, setClaimCode] = useState("");
  const [claimStatus, setClaimStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  const loadData = () => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : { user: null }))
      .then(async (me) => {
        if (!me?.user) {
          setUnauthorized(true);
          return;
        }
        const r = await fetch("/api/referrals");
        if (r.status === 401) {
          setUnauthorized(true);
          return;
        }
        if (r.ok) setData(await r.json());
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCopy = () => {
    if (!data?.referralUrl) return;
    navigator.clipboard.writeText(data.referralUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setClaimStatus(null);
    const res = await fetch("/api/referrals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: claimCode }),
    });
    const d = await res.json();
    if (res.ok) {
      setClaimStatus({ ok: true, msg: "Referral code linked cleanly." });
      setClaimCode("");
      loadData();
    } else {
      setClaimStatus({ ok: false, msg: d.error || "Unable to apply code." });
    }
  };

  return (
    <div className="min-h-screen py-12 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto space-y-8">
      <div className="rounded-[20px] p-6 sm:p-8 bg-[#111615] border border-white/[0.08] space-y-3">
        <div className="inline-flex items-center space-x-2 px-3 py-1 rounded bg-[#D8B77A]/15 text-[#D8B77A] text-[11px] font-mono font-semibold uppercase">
          <Gift className="w-3.5 h-3.5" />
          <span>NIMBLUX VERIFIED REFERRALS</span>
        </div>
        <h1 className="text-2xl sm:text-4xl font-bold text-[#F5F1E8]">Referrals &amp; Points Ledger</h1>
        <p className="text-xs sm:text-sm text-[#A9AAA5] max-w-2xl">
          Invite classmates to discover verified internships, scholarships, and hackathons. Every verified non-self signup awards +50 ledger points visible on your profile and leaderboard.
        </p>
      </div>

      {loading ? (
        <div className="py-12 flex justify-center">
          <div className="w-8 h-8 rounded-full border-2 border-[#D8B77A] border-t-transparent animate-spin" />
        </div>
      ) : unauthorized ? (
        <div className="p-8 rounded-2xl bg-[#111615] border border-white/[0.08] text-center space-y-4">
          <p className="text-sm text-[#F5F1E8]">Sign in to view your unique referral link and point transactions.</p>
          <Link href="/login?redirect=/referrals" className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-[#D8B77A] text-[#090B0B] text-xs font-semibold">
            <span>Sign In</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      ) : data ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="p-5 rounded-2xl bg-[#111615] border border-white/[0.08]">
              <div className="text-[11px] font-mono uppercase text-[#7E807B]">Friends Joined</div>
              <div className="text-3xl font-bold text-[#F5F1E8] mt-1">{data.referralCount ?? data.referrals?.length ?? 0}</div>
            </div>
            <div className="p-5 rounded-2xl bg-[#111615] border border-white/[0.08]">
              <div className="text-[11px] font-mono uppercase text-[#7E807B]">Verified Points Balance</div>
              <div className="text-3xl font-bold text-[#D8B77A] mt-1">{data.pointsBalance} pts</div>
            </div>
            <div className="p-5 rounded-2xl bg-[#111615] border border-white/[0.08] md:col-span-2 space-y-2">
              <div className="text-[11px] font-mono uppercase text-[#7E807B]">Your Shareable Invite Link ({data.referralCode})</div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={data.referralUrl}
                  className="flex-1 px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs font-mono text-[#F5F1E8]"
                />
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-lg bg-[#D8B77A] text-[#090B0B] text-xs font-semibold"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? "Copied" : "Copy"}</span>
                </button>
              </div>
            </div>
          </div>

          {!data.referredByCode && (
            <form onSubmit={handleClaim} className="p-5 rounded-2xl bg-[#111615] border border-white/[0.08] space-y-3">
              <div className="text-xs font-semibold text-[#F5F1E8]">Were you invited by a friend or campus lead? Enter their code:</div>
              <div className="flex gap-2 max-w-md">
                <input
                  type="text"
                  value={claimCode}
                  onChange={(e) => setClaimCode(e.target.value)}
                  placeholder="NMX-XXXXXXXX"
                  className="flex-1 px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs font-mono text-[#F5F1E8]"
                />
                <button type="submit" className="px-4 py-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-xs font-semibold text-[#F5F1E8]">
                  Apply Code
                </button>
              </div>
              {claimStatus && (
                <div className={`text-xs ${claimStatus.ok ? "text-emerald-300" : "text-rose-300"}`}>{claimStatus.msg}</div>
              )}
            </form>
          )}

          <div className="p-6 rounded-2xl bg-[#111615] border border-white/[0.08] space-y-3">
            <div className="flex items-center space-x-2 text-sm font-semibold text-[#F5F1E8]">
              <Gift className="w-4 h-4 text-[#D8B77A]" />
              <span>Your Referrals ({data.referralCount ?? data.referrals?.length ?? 0})</span>
            </div>
            {!data.referrals?.length ? (
              <p className="text-xs text-[#7E807B]">No one has joined with your link yet. Share it above — every verified signup adds +50 pts.</p>
            ) : (
              <div className="space-y-2">
                {data.referrals.map((r: any) => (
                  <div key={r.id} className="flex items-center justify-between p-3 rounded-xl bg-[#090B0B] border border-white/[0.06] text-xs">
                    <div>
                      <div className="text-[#F5F1E8] font-medium">{r.referredUser?.name || "NIMBLUX student"}</div>
                      <div className="text-[10.5px] font-mono text-[#7E807B]">Joined {new Date(r.createdAt).toLocaleDateString("en-IN")}</div>
                    </div>
                    <span className="font-mono font-bold text-[#8FA58E]">+{r.pointsAwarded} pts</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="p-6 rounded-2xl bg-[#111615] border border-white/[0.08] space-y-3">
            <div className="flex items-center space-x-2 text-sm font-semibold text-[#F5F1E8]">
              <Award className="w-4 h-4 text-[#D8B77A]" />
              <span>Points Audit Ledger ({data.transactions?.length || 0})</span>
            </div>
            {data.transactions?.length === 0 ? (
              <p className="text-xs text-[#7E807B]">No point transactions yet.</p>
            ) : (
              <div className="space-y-2">
                {data.transactions.map((t: any) => (
                  <div key={t.id} className="flex items-center justify-between p-3 rounded-xl bg-[#090B0B] border border-white/[0.06] text-xs">
                    <div>
                      <div className="text-[#F5F1E8] font-medium">{t.reason}</div>
                      <div className="text-[10.5px] font-mono text-[#7E807B]">{new Date(t.createdAt).toLocaleDateString("en-IN")}</div>
                    </div>
                    <span className="font-mono font-bold text-[#8FA58E]">+{t.amount} pts</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
