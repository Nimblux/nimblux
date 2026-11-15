"use client";

import React, { useState, useEffect } from "react";
import { Mail, CheckCircle2, Clock, XCircle, Users, ShieldCheck, Download } from "lucide-react";
import { formatDate } from "@/lib/utils";

export default function AdminNewsletterPage() {
  const [data, setData] = useState<any>({ subscribers: [], stats: {} });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/newsletter")
      .then((res) => res.json())
      .then((json) => {
        setData(json);
      })
      .catch((e) => console.error(e))
      .finally(() => setLoading(false));
  }, []);

  const stats = data.stats || {};
  const subscribers = data.subscribers || [];

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <div className="pb-6 border-b border-white/[0.08]">
        <div className="flex items-center space-x-2 text-[#D8B77A] text-xs font-mono uppercase tracking-wider mb-1 font-semibold">
          <Mail className="w-3.5 h-3.5" />
          <span>AUDIENCE RETENTION & EMAIL SUITE</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-[700] text-[#F5F1E8]">
          Newsletter Subscribers Registry
        </h1>
        <p className="text-xs text-[#A9AAA5] mt-1">
          Monitor double opt-in confirmations, category preferences, and subscriber retention rates.
        </p>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-5 rounded-[16px] bg-[#111615] border border-white/[0.08] space-y-1">
          <div className="text-2xl font-bold text-[#F5F1E8] font-mono">{stats.total || 0}</div>
          <div className="text-xs text-[#A9AAA5]">Total Signups</div>
        </div>

        <div className="p-5 rounded-[16px] bg-[#111615] border border-white/[0.08] space-y-1">
          <div className="text-2xl font-bold text-[#8FA58E] font-mono">{stats.confirmed || 0}</div>
          <div className="text-xs text-[#A9AAA5]">Confirmed (Double Opt-In)</div>
        </div>

        <div className="p-5 rounded-[16px] bg-[#111615] border border-white/[0.08] space-y-1">
          <div className="text-2xl font-bold text-[#D8B77A] font-mono">{stats.pending || 0}</div>
          <div className="text-xs text-[#A9AAA5]">Pending Confirmation</div>
        </div>

        <div className="p-5 rounded-[16px] bg-[#111615] border border-white/[0.08] space-y-1">
          <div className="text-2xl font-bold text-[#7E807B] font-mono">{stats.unsubscribed || 0}</div>
          <div className="text-xs text-[#A9AAA5]">Unsubscribed</div>
        </div>
      </div>

      {/* Subscribers Table */}
      {loading ? (
        <div className="text-center py-20 text-xs text-[#A9AAA5] font-mono">
          Loading subscribers registry...
        </div>
      ) : subscribers.length === 0 ? (
        <div className="p-12 rounded-[18px] bg-[#111615] border border-white/[0.08] text-center space-y-2">
          <Mail className="w-8 h-8 text-[#A9AAA5] mx-auto" />
          <h3 className="text-base font-semibold text-[#F5F1E8]">No Subscribers Yet</h3>
          <p className="text-xs text-[#A9AAA5]">New subscribers will appear here upon signup.</p>
        </div>
      ) : (
        <div className="rounded-[18px] bg-[#111615] border border-white/[0.08] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0E1110] border-b border-white/[0.08] text-[#7E807B] font-mono uppercase tracking-wider text-[10.5px]">
                <tr>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Categories</th>
                  <th className="py-3 px-4">Consent Given</th>
                  <th className="py-3 px-4">Date Subscribed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-[#D6D5CD]">
                {subscribers.map((s: any) => (
                  <tr key={s.id} className="hover:bg-[#151A18] transition-colors">
                    <td className="py-3.5 px-4 font-mono font-medium text-[#F5F1E8]">{s.email}</td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-[5px] font-mono text-[10px] ${
                          s.status === "CONFIRMED"
                            ? "bg-[#8FA58E]/15 text-[#8FA58E] border border-[#8FA58E]/30"
                            : s.status === "PENDING"
                            ? "bg-[#D8B77A]/15 text-[#D8B77A] border border-[#D8B77A]/30"
                            : "bg-white/[0.05] text-[#7E807B] border border-white/[0.08]"
                        }`}
                      >
                        {s.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-[#A9AAA5] max-w-xs truncate">{s.categories}</td>
                    <td className="py-3.5 px-4 font-mono text-[#8FA58E]">
                      {s.consentGiven ? "Verified Yes" : "No"}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[#7E807B]">{formatDate(s.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
