"use client";

import React, { useEffect, useState } from "react";
import { ShieldCheck, Sliders, Mail, Sparkles, Building2, Award, BarChart3 } from "lucide-react";

export default function AdminOperationsPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"analytics" | "flags" | "audit" | "partners" | "ambassadors" | "emails" | "ai">("analytics");

  const loadData = () => {
    fetch("/api/admin/operations")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleToggleFlag = async (key: string, current: boolean) => {
    const res = await fetch("/api/admin/operations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "TOGGLE_FLAG", key, enabled: !current }),
    });
    if (res.ok) loadData();
  };

  const handlePartnerStatus = async (id: string, status: string) => {
    const res = await fetch("/api/admin/operations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "PARTNER_STATUS", id, status }),
    });
    if (res.ok) loadData();
  };

  const handleAmbassadorStatus = async (id: string, status: string) => {
    const res = await fetch("/api/admin/operations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "AMBASSADOR_STATUS", id, status }),
    });
    if (res.ok) loadData();
  };

  if (loading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-bronze-400 border-t-transparent animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-charcoal-cardBorder">
        <h1 className="font-serif-heading text-2xl sm:text-3xl text-ivory-100">
          NIMBLUX 2.0 Operations &amp; Governance
        </h1>
        <p className="text-xs text-ivory-400 mt-1">
          Authentic executive metrics, runtime feature flags, immutable audit logs, email logs, AI usage, partners, and ambassadors.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { key: "analytics", label: "Analytics", icon: BarChart3 },
          { key: "flags", label: "Feature Flags", icon: Sliders },
          { key: "audit", label: "Audit Logs", icon: ShieldCheck },
          { key: "partners", label: "Partners", icon: Building2 },
          { key: "ambassadors", label: "Ambassadors", icon: Award },
          { key: "emails", label: "Email Logs", icon: Mail },
          { key: "ai", label: "AI Usage & Billing", icon: Sparkles },
        ].map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key as any)}
            className={`inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-mono border transition-colors ${
              tab === key
                ? "bg-bronze-500/20 text-bronze-300 border-bronze-500/40 font-semibold"
                : "bg-charcoal-card text-ivory-400 border-charcoal-cardBorder hover:text-ivory-100"
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {data && tab === "analytics" && (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {Object.entries(data.executiveMetrics || {}).map(([k, v]) => (
            <div key={k} className="p-5 rounded-2xl bg-charcoal-card border border-charcoal-cardBorder">
              <div className="text-[11px] font-mono uppercase text-ivory-500">{k.replace(/([A-Z])/g, " $1")}</div>
              <div className="text-3xl font-bold text-ivory-100 mt-1">{String(v)}</div>
            </div>
          ))}
        </div>
      )}

      {data && tab === "flags" && (
        <div className="space-y-3">
          {(data.flags || []).map((f: any) => (
            <div key={f.key} className="p-4 rounded-2xl bg-charcoal-card border border-charcoal-cardBorder flex items-center justify-between gap-4">
              <div>
                <div className="flex items-center space-x-2">
                  <span className="font-semibold text-sm text-ivory-100">{f.name}</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-charcoal-900 text-bronze-300">{f.phase}</span>
                  {f.requiresEnv && (
                    <span className={`text-[10px] font-mono px-2 py-0.5 rounded ${f.envConfigured ? "bg-emerald-500/15 text-emerald-300" : "bg-rose-500/15 text-rose-300"}`}>
                      {f.requiresEnv}: {f.envConfigured ? "Configured" : "Not Set"}
                    </span>
                  )}
                </div>
                <p className="text-xs text-ivory-400 mt-0.5">{f.description}</p>
              </div>
              <button
                type="button"
                onClick={() => handleToggleFlag(f.key, f.storedEnabled)}
                className={`px-4 py-1.5 rounded-xl text-xs font-mono font-bold border ${
                  f.enabled
                    ? "bg-forest-500/20 text-forest-300 border-forest-500/40"
                    : "bg-charcoal-900 text-ivory-400 border-charcoal-cardBorder"
                }`}
              >
                {f.enabled ? "ENABLED" : f.storedEnabled && !f.envConfigured ? "GATED BY ENV" : "DISABLED"}
              </button>
            </div>
          ))}
        </div>
      )}

      {data && tab === "audit" && (
        <div className="space-y-2">
          {(data.auditLogs || []).map((log: any) => (
            <div key={log.id} className="p-3.5 rounded-xl bg-charcoal-card border border-charcoal-cardBorder flex items-center justify-between text-xs gap-4">
              <div>
                <span className="font-mono font-bold text-bronze-300">{log.action}</span>
                <span className="text-ivory-400 ml-2">{log.targetType} ({log.targetId})</span>
                <div className="text-[10.5px] font-mono text-ivory-500">By {log.admin?.email || log.adminId} • IP {log.ipAddress || "—"}</div>
              </div>
              <span className="text-[11px] font-mono text-ivory-500">{new Date(log.createdAt).toLocaleString("en-IN")}</span>
            </div>
          ))}
        </div>
      )}

      {data && tab === "partners" && (
        <div className="space-y-3">
          {(data.partners || []).length === 0 ? (
            <p className="text-xs text-ivory-500">No partner inquiries submitted yet.</p>
          ) : (
            data.partners.map((p: any) => (
              <div key={p.id} className="p-4 rounded-2xl bg-charcoal-card border border-charcoal-cardBorder flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="space-y-1">
                  <div className="font-semibold text-sm text-ivory-100">{p.organizationName} ({p.partnershipType})</div>
                  <div className="text-ivory-400">{p.contactName} • {p.contactEmail}</div>
                  <p className="text-ivory-500">{p.message}</p>
                </div>
                <select
                  value={p.status}
                  onChange={(e) => handlePartnerStatus(p.id, e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-charcoal-900 border border-charcoal-cardBorder text-ivory-100"
                >
                  <option value="NEW">NEW</option>
                  <option value="IN_REVIEW">IN_REVIEW</option>
                  <option value="APPROVED">APPROVED</option>
                  <option value="ARCHIVED">ARCHIVED</option>
                </select>
              </div>
            ))
          )}
        </div>
      )}

      {data && tab === "ambassadors" && (
        <div className="space-y-3">
          {(data.ambassadors || []).length === 0 ? (
            <p className="text-xs text-ivory-500">No campus ambassador applications yet.</p>
          ) : (
            data.ambassadors.map((a: any) => (
              <div key={a.id} className="p-4 rounded-2xl bg-charcoal-card border border-charcoal-cardBorder flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="space-y-1">
                  <div className="font-semibold text-sm text-ivory-100">{a.user?.name} — {a.college}</div>
                  <div className="text-ivory-400">{a.user?.email} • Grad {a.graduationYear}</div>
                  <p className="text-ivory-500">{a.motivation}</p>
                </div>
                <select
                  value={a.status}
                  onChange={(e) => handleAmbassadorStatus(a.id, e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-charcoal-900 border border-charcoal-cardBorder text-ivory-100"
                >
                  <option value="PENDING">PENDING</option>
                  <option value="APPROVED">APPROVED</option>
                  <option value="REJECTED">REJECTED</option>
                </select>
              </div>
            ))
          )}
        </div>
      )}

      {data && tab === "emails" && (
        <div className="space-y-2">
          {(data.emailJobs || []).length === 0 ? (
            <p className="text-xs text-ivory-500">No tracked email jobs logged yet.</p>
          ) : (
            data.emailJobs.map((j: any) => (
              <div key={j.id} className="p-3.5 rounded-xl bg-charcoal-card border border-charcoal-cardBorder flex items-center justify-between text-xs gap-4">
                <div>
                  <span className="font-mono font-bold text-bronze-300">{j.templateKey}</span>
                  <span className="text-ivory-100 ml-2">{j.subject}</span>
                  <div className="text-[10.5px] font-mono text-ivory-500">To: {j.recipientEmail} {j.lastError ? `• ${j.lastError}` : ""}</div>
                </div>
                <span className="px-2 py-0.5 rounded font-mono text-[10.5px] bg-charcoal-900 text-ivory-300">{j.status}</span>
              </div>
            ))
          )}
        </div>
      )}

      {data && tab === "ai" && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-charcoal-card border border-charcoal-cardBorder text-xs space-y-1">
            <div className="font-semibold text-ivory-100">Payment Gateway Status ({data.paymentStatus?.provider})</div>
            <div className="font-mono text-ivory-400">
              Credentials Configured: {String(data.paymentStatus?.credentialsConfigured)} • Live Checkout Enabled: {String(data.paymentStatus?.enabled)}
            </div>
          </div>
          <div className="space-y-2">
            {(data.aiUsageSummary || []).length === 0 ? (
              <p className="text-xs text-ivory-500">No AI usage runs recorded yet.</p>
            ) : (
              data.aiUsageSummary.map((row: any) => (
                <div key={`${row.toolType}-${row.provider}`} className="p-3.5 rounded-xl bg-charcoal-card border border-charcoal-cardBorder flex items-center justify-between text-xs">
                  <span className="font-mono text-ivory-100">{row.toolType} ({row.provider})</span>
                  <span className="font-mono font-bold text-bronze-300">{row.runs} runs</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
