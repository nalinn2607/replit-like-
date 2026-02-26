import { useState, useEffect } from "react";
import {
  LineChart, Line, AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend, ReferenceLine
} from "recharts";

// ─── Synthetic Data ───────────────────────────────────────────────────────────

const kpis = [
  { label: "Active Loans", value: "48,320", delta: "+2.1%", dir: "up", sub: "vs last month" },
  { label: "Portfolio Balance", value: "$77.3M", delta: "+1.4%", dir: "up", sub: "vs last month" },
  { label: "Current Charge-Off Rate", value: "9.8%", delta: "-0.3pp", dir: "down", sub: "30-day trailing" },
  { label: "At-Risk Balance", value: "$12.1M", delta: "+$0.9M", dir: "up", sub: "risk tier ≥ HIGH" },
  { label: "30-Day Delinquency", value: "14.2%", delta: "-0.8pp", dir: "down", sub: "vs prior period" },
  { label: "Intervention Cure Rate", value: "34.7%", delta: "+5.2pp", dir: "down", sub: "last 90 days" },
];

const forecastData = [
  { month: "Oct '24", actual: 8.9, forecast: null, low: null, high: null },
  { month: "Nov '24", actual: 9.1, forecast: null, low: null, high: null },
  { month: "Dec '24", actual: 9.6, forecast: null, low: null, high: null },
  { month: "Jan '25", actual: 9.4, forecast: null, low: null, high: null },
  { month: "Feb '25", actual: 9.8, forecast: 9.8, low: 9.4, high: 10.3 },
  { month: "Mar '25", actual: null, forecast: 9.5, low: 8.9, high: 10.2 },
  { month: "Apr '25", actual: null, forecast: 9.1, low: 8.3, high: 10.0 },
  { month: "May '25", actual: null, forecast: 8.7, low: 7.8, high: 9.7 },
];

const riskTierData = [
  { tier: "LOW", count: 31240, balance: 44.2, color: "#22c55e" },
  { tier: "ELEVATED", count: 9870, balance: 16.8, color: "#f59e0b" },
  { tier: "HIGH", count: 5410, balance: 10.4, color: "#f97316" },
  { tier: "CRITICAL", count: 1800, balance: 5.9, color: "#ef4444" },
];

const channelData = [
  { channel: "Online", chargeOff: 11.2, delinquent: 16.1, volume: 28900 },
  { channel: "Retail", chargeOff: 7.9, delinquent: 11.8, volume: 19420 },
];

const vintageData = [
  { vintage: "Q1 '24", chargeOff: 11.4, loans: 12400 },
  { vintage: "Q2 '24", chargeOff: 9.8, loans: 13200 },
  { vintage: "Q3 '24", chargeOff: 8.6, loans: 11800 },
  { vintage: "Q4 '24", chargeOff: 5.2, loans: 10920 },
];

const interventionData = [
  { name: "Proactive SMS", sent: 3820, cured: 1240, rate: 32.5 },
  { name: "Payment Plan Offer", sent: 2100, cured: 890, rate: 42.4 },
  { name: "Agent Outreach", sent: 1560, cured: 610, rate: 39.1 },
  { name: "Hardship Deferral", sent: 740, cured: 380, rate: 51.4 },
  { name: "Self-Cure Portal", sent: 2980, cured: 710, rate: 23.8 },
];

const earlyWarningLoans = [
  { id: "LN-88421", name: "J. Ramirez", amount: 1600, channel: "Retail", score: 91, tier: "CRITICAL", daysPastDue: 0, dtpTrend: "↑↑", nextDue: "Feb 28", recommended: "Deferral Offer" },
  { id: "LN-72194", name: "M. Okafor", amount: 1400, channel: "Online", score: 84, tier: "CRITICAL", daysPastDue: 12, dtpTrend: "↑↑", nextDue: "Feb 25", recommended: "Agent Call" },
  { id: "LN-55033", name: "T. Nguyen", amount: 2000, channel: "Online", score: 78, tier: "HIGH", daysPastDue: 0, dtpTrend: "↑", nextDue: "Mar 3", recommended: "SMS Reminder" },
  { id: "LN-61887", name: "A. Williams", amount: 1750, channel: "Retail", score: 74, tier: "HIGH", daysPastDue: 5, dtpTrend: "↑", nextDue: "Feb 27", recommended: "Payment Plan" },
  { id: "LN-39012", name: "D. Patel", amount: 1200, channel: "Online", score: 71, tier: "HIGH", daysPastDue: 0, dtpTrend: "→", nextDue: "Mar 1", recommended: "SMS Reminder" },
  { id: "LN-44567", name: "C. Martinez", amount: 1600, channel: "Retail", score: 68, tier: "HIGH", daysPastDue: 0, dtpTrend: "↑", nextDue: "Mar 5", recommended: "Portal Nudge" },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

const tierColors = { LOW: "#22c55e", ELEVATED: "#f59e0b", HIGH: "#f97316", CRITICAL: "#ef4444" };
const tierBg = { LOW: "#14532d22", ELEVATED: "#78350f22", HIGH: "#7c2d1222", CRITICAL: "#7f1d1d33" };

function Badge({ tier }) {
  return (
    <span style={{ background: tierBg[tier], color: tierColors[tier], border: `1px solid ${tierColors[tier]}44` }}
      className="px-2 py-0.5 rounded text-xs font-bold tracking-wider">
      {tier}
    </span>
  );
}

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div style={{ background: "#0f172a", border: "1px solid #1e3a5f", borderRadius: 8, padding: "10px 14px" }}>
        <p style={{ color: "#94a3b8", fontSize: 12, marginBottom: 4 }}>{label}</p>
        {payload.map((p, i) => p.value !== null && (
          <p key={i} style={{ color: p.color || "#e2e8f0", fontSize: 13 }}>
            {p.name}: <strong>{typeof p.value === "number" ? p.value.toFixed(1) + "%" : p.value}</strong>
          </p>
        ))}
      </div>
    );
  }
  return null;
};

// ─── Main Dashboard ───────────────────────────────────────────────────────────

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState("overview");
  const [now, setNow] = useState("");

  useEffect(() => {
    setNow(new Date().toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" }));
  }, []);

  return (
    <div style={{ fontFamily: "'IBM Plex Mono', 'Courier New', monospace", background: "#060d1a", minHeight: "100vh", color: "#e2e8f0" }}>
      
      {/* Header */}
      <div style={{ background: "#0a1628", borderBottom: "1px solid #1e3a5f", padding: "14px 28px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#22c55e", boxShadow: "0 0 8px #22c55e" }} />
          <span style={{ fontSize: 11, color: "#64748b", letterSpacing: 3, textTransform: "uppercase" }}>LIVE</span>
          <span style={{ color: "#3b82f6", fontSize: 14, fontWeight: 700, letterSpacing: 2 }}>CHARGE-OFF INTELLIGENCE PLATFORM</span>
        </div>
        <div style={{ display: "flex", gap: 24, alignItems: "center" }}>
          <span style={{ fontSize: 11, color: "#475569" }}>{now}</span>
          <span style={{ fontSize: 11, color: "#475569", letterSpacing: 1 }}>Portfolio: <span style={{ color: "#94a3b8" }}>NATIONAL_PORTFOLIO_01</span></span>
          <div style={{ width: 28, height: 28, borderRadius: "50%", background: "#1e3a5f", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, color: "#3b82f6" }}>MR</div>
        </div>
      </div>

      {/* Nav Tabs */}
      <div style={{ background: "#0a1628", borderBottom: "1px solid #1e3a5f", padding: "0 28px", display: "flex", gap: 4 }}>
        {["overview", "forecast", "interventions", "early warning"].map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            style={{ padding: "10px 16px", fontSize: 11, letterSpacing: 1.5, textTransform: "uppercase", background: "none", border: "none", cursor: "pointer", color: activeTab === tab ? "#3b82f6" : "#475569", borderBottom: activeTab === tab ? "2px solid #3b82f6" : "2px solid transparent", fontFamily: "inherit" }}>
            {tab}
          </button>
        ))}
      </div>

      <div style={{ padding: "24px 28px", maxWidth: 1400, margin: "0 auto" }}>

        {/* KPI Strip */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(6,1fr)", gap: 12, marginBottom: 24 }}>
          {kpis.map((k, i) => (
            <div key={i} style={{ background: "#0a1628", border: "1px solid #1e3a5f", borderRadius: 8, padding: "14px 16px" }}>
              <div style={{ fontSize: 10, color: "#475569", letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 6 }}>{k.label}</div>
              <div style={{ fontSize: 20, fontWeight: 700, color: "#f1f5f9", letterSpacing: -0.5, marginBottom: 4 }}>{k.value}</div>
              <div style={{ fontSize: 11, color: k.dir === "down" && k.label.includes("Charge") ? "#22c55e" : k.dir === "up" && k.label.includes("Risk") ? "#ef4444" : "#94a3b8" }}>
                {k.delta} <span style={{ color: "#475569" }}>{k.sub}</span>
              </div>
            </div>
          ))}
        </div>

        {/* OVERVIEW TAB */}
        {activeTab === "overview" && (
          <div style={{ display: "grid", gridTemplateColumns: "1.6fr 1fr", gap: 20 }}>

            {/* Left column */}
            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>

              {/* Charge-off Forecast Preview */}
              <div style={{ background: "#0a1628", border: "1px solid #1e3a5f", borderRadius: 10, padding: "20px 24px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 }}>
                  <div>
                    <div style={{ fontSize: 11, color: "#475569", letterSpacing: 2, textTransform: "uppercase" }}>Charge-Off Rate Trajectory</div>
                    <div style={{ fontSize: 14, color: "#94a3b8", marginTop: 2 }}>Actual vs. AI Forecast with 90% confidence band</div>
                  </div>
                  <div style={{ display: "flex", gap: 16, fontSize: 11, color: "#475569" }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 6 }}><span style={{ width: 20, height: 2, background: "#3b82f6", display: "inline-block" }} />Actual</span>
                    <span style={{ display: "flex", alignItems: "center", gap: 6 }}><span style={{ width: 20, height: 2, background: "#f59e0b", display: "inline-block", borderStyle: "dashed" }} />Forecast</span>
                    <span style={{ display: "flex", alignItems: "center", gap: 6 }}><span style={{ width: 20, height: 10, background: "#f59e0b22", display: "inline-block" }} />90% CI</span>
                  </div>
                </div>
                <ResponsiveContainer width="100%" height={220}>
                  <AreaChart data={forecastData} margin={{ top: 5, right: 10, bottom: 0, left: 0 }}>
                    <defs>
                      <linearGradient id="ciGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.15} />
                        <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e3a5f" vertical={false} />
                    <XAxis dataKey="month" tick={{ fill: "#475569", fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: "#475569", fontSize: 11 }} axisLine={false} tickLine={false} domain={[6, 12]} tickFormatter={v => v + "%"} />
                    <Tooltip content={<CustomTooltip />} />
                    <ReferenceLine x="Feb '25" stroke="#3b82f6" strokeDasharray="4 4" strokeWidth={1} />
                    <Area dataKey="high" stroke="none" fill="url(#ciGrad)" name="CI High" />
                    <Area dataKey="low" stroke="none" fill="#060d1a" name="CI Low" />
                    <Line dataKey="actual" stroke="#3b82f6" strokeWidth={2.5} dot={{ fill: "#3b82f6", r: 3 }} name="Actual" connectNulls={false} />
                    <Line dataKey="forecast" stroke="#f59e0b" strokeWidth={2} strokeDasharray="6 4" dot={{ fill: "#f59e0b", r: 3 }} name="Forecast" connectNulls={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              {/* Vintage Analysis */}
              <div style={{ background: "#0a1628", border: "1px solid #1e3a5f", borderRadius: 10, padding: "20px 24px" }}>
                <div style={{ fontSize: 11, color: "#475569", letterSpacing: 2, textTransform: "uppercase", marginBottom: 4 }}>Vintage Charge-Off by Origination Quarter</div>
                <div style={{ fontSize: 12, color: "#64748b", marginBottom: 18 }}>Newer vintages showing improved underwriting signal</div>
                <ResponsiveContainer width="100%" height={160}>
                  <BarChart data={vintageData} barCategoryGap="40%" margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e3a5f" vertical={false} />
                    <XAxis dataKey="vintage" tick={{ fill: "#475569", fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: "#475569", fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={v => v + "%"} />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="chargeOff" name="Charge-Off Rate" radius={[4, 4, 0, 0]}>
                      {vintageData.map((e, i) => <Cell key={i} fill={e.chargeOff > 10 ? "#ef4444" : e.chargeOff > 8 ? "#f97316" : "#22c55e"} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Right column */}
            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>

              {/* Risk Tier Donut */}
              <div style={{ background: "#0a1628", border: "1px solid #1e3a5f", borderRadius: 10, padding: "20px 24px" }}>
                <div style={{ fontSize: 11, color: "#475569", letterSpacing: 2, textTransform: "uppercase", marginBottom: 18 }}>Portfolio Risk Distribution</div>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <ResponsiveContainer width={160} height={160}>
                    <PieChart>
                      <Pie data={riskTierData} dataKey="count" cx="50%" cy="50%" innerRadius={50} outerRadius={75} paddingAngle={3}>
                        {riskTierData.map((e, i) => <Cell key={i} fill={e.color} />)}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 10 }}>
                    {riskTierData.map((t, i) => (
                      <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <div style={{ width: 8, height: 8, borderRadius: 2, background: t.color }} />
                          <span style={{ fontSize: 11, color: "#94a3b8" }}>{t.tier}</span>
                        </div>
                        <div style={{ textAlign: "right" }}>
                          <div style={{ fontSize: 13, fontWeight: 700, color: t.color }}>{t.count.toLocaleString()}</div>
                          <div style={{ fontSize: 10, color: "#475569" }}>${t.balance}M</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Channel Comparison */}
              <div style={{ background: "#0a1628", border: "1px solid #1e3a5f", borderRadius: 10, padding: "20px 24px" }}>
                <div style={{ fontSize: 11, color: "#475569", letterSpacing: 2, textTransform: "uppercase", marginBottom: 18 }}>Channel Performance</div>
                {channelData.map((c, i) => (
                  <div key={i} style={{ marginBottom: 18 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                      <span style={{ fontSize: 13, color: "#94a3b8", fontWeight: 600 }}>{c.channel}</span>
                      <span style={{ fontSize: 11, color: "#475569" }}>{c.volume.toLocaleString()} loans</span>
                    </div>
                    <div style={{ marginBottom: 6 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: "#475569", marginBottom: 4 }}>
                        <span>Charge-Off Rate</span><span style={{ color: c.chargeOff > 10 ? "#ef4444" : "#f97316" }}>{c.chargeOff}%</span>
                      </div>
                      <div style={{ height: 5, background: "#1e3a5f", borderRadius: 99 }}>
                        <div style={{ width: `${(c.chargeOff / 15) * 100}%`, height: "100%", background: c.chargeOff > 10 ? "#ef4444" : "#f97316", borderRadius: 99 }} />
                      </div>
                    </div>
                    <div>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: "#475569", marginBottom: 4 }}>
                        <span>30-Day Delinquency</span><span style={{ color: "#f59e0b" }}>{c.delinquent}%</span>
                      </div>
                      <div style={{ height: 5, background: "#1e3a5f", borderRadius: 99 }}>
                        <div style={{ width: `${(c.delinquent / 20) * 100}%`, height: "100%", background: "#f59e0b", borderRadius: 99 }} />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

            </div>
          </div>
        )}

        {/* FORECAST TAB */}
        {activeTab === "forecast" && (
          <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 20 }}>
            <div style={{ background: "#0a1628", border: "1px solid #1e3a5f", borderRadius: 10, padding: "24px" }}>
              <div style={{ fontSize: 11, color: "#475569", letterSpacing: 2, textTransform: "uppercase", marginBottom: 4 }}>90-Day Charge-Off Forecast</div>
              <div style={{ fontSize: 12, color: "#64748b", marginBottom: 20 }}>Monte Carlo simulation — 10,000 runs — base scenario</div>
              <ResponsiveContainer width="100%" height={300}>
                <AreaChart data={forecastData}>
                  <defs>
                    <linearGradient id="ciG" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e3a5f" vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: "#475569", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "#475569", fontSize: 11 }} axisLine={false} tickLine={false} domain={[6, 12]} tickFormatter={v => v + "%"} />
                  <Tooltip content={<CustomTooltip />} />
                  <ReferenceLine x="Feb '25" stroke="#3b82f6" strokeDasharray="4 4" label={{ value: "TODAY", position: "top", fill: "#3b82f6", fontSize: 10 }} />
                  <Area dataKey="high" stroke="none" fill="url(#ciG)" name="Upper CI" />
                  <Area dataKey="low" stroke="none" fill="#060d1a" name="Lower CI" />
                  <Line dataKey="actual" stroke="#3b82f6" strokeWidth={2.5} dot={{ fill: "#3b82f6", r: 4 }} name="Actual" />
                  <Line dataKey="forecast" stroke="#f59e0b" strokeWidth={2} strokeDasharray="6 4" dot={{ fill: "#f59e0b", r: 4 }} name="Forecast" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {[
                { label: "Mar '25 Forecast", val: "9.5%", range: "8.9% – 10.2%", confidence: "90%" },
                { label: "Apr '25 Forecast", val: "9.1%", range: "8.3% – 10.0%", confidence: "90%" },
                { label: "May '25 Forecast", val: "8.7%", range: "7.8% – 9.7%", confidence: "90%" },
                { label: "Q2 Dollar Exposure", val: "$11.4M", range: "$9.8M – $13.2M", confidence: "90%" },
              ].map((item, i) => (
                <div key={i} style={{ background: "#0a1628", border: "1px solid #1e3a5f", borderRadius: 10, padding: "18px 20px" }}>
                  <div style={{ fontSize: 10, color: "#475569", letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 8 }}>{item.label}</div>
                  <div style={{ fontSize: 26, fontWeight: 700, color: "#f59e0b", marginBottom: 6 }}>{item.val}</div>
                  <div style={{ fontSize: 11, color: "#64748b" }}>Range: <span style={{ color: "#94a3b8" }}>{item.range}</span></div>
                  <div style={{ fontSize: 11, color: "#64748b" }}>Confidence: <span style={{ color: "#22c55e" }}>{item.confidence}</span></div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* INTERVENTIONS TAB */}
        {activeTab === "interventions" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
            <div style={{ background: "#0a1628", border: "1px solid #1e3a5f", borderRadius: 10, padding: "24px" }}>
              <div style={{ fontSize: 11, color: "#475569", letterSpacing: 2, textTransform: "uppercase", marginBottom: 20 }}>Intervention Effectiveness — Cure Rate by Type</div>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={interventionData} layout="vertical" margin={{ left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e3a5f" horizontal={false} />
                  <XAxis type="number" tick={{ fill: "#475569", fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={v => v + "%"} />
                  <YAxis type="category" dataKey="name" tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} width={130} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="rate" name="Cure Rate" radius={[0, 4, 4, 0]}>
                    {interventionData.map((e, i) => <Cell key={i} fill={e.rate > 40 ? "#22c55e" : e.rate > 30 ? "#3b82f6" : "#f59e0b"} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div style={{ background: "#0a1628", border: "1px solid #1e3a5f", borderRadius: 10, padding: "24px" }}>
              <div style={{ fontSize: 11, color: "#475569", letterSpacing: 2, textTransform: "uppercase", marginBottom: 20 }}>Intervention Volume & Outcomes</div>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid #1e3a5f" }}>
                    {["Type", "Sent", "Cured", "Rate"].map(h => (
                      <th key={h} style={{ textAlign: h === "Type" ? "left" : "right", padding: "8px 10px", fontSize: 10, color: "#475569", letterSpacing: 1, textTransform: "uppercase" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {interventionData.map((r, i) => (
                    <tr key={i} style={{ borderBottom: "1px solid #0f1e35" }}>
                      <td style={{ padding: "10px", color: "#94a3b8" }}>{r.name}</td>
                      <td style={{ padding: "10px", textAlign: "right", color: "#64748b" }}>{r.sent.toLocaleString()}</td>
                      <td style={{ padding: "10px", textAlign: "right", color: "#64748b" }}>{r.cured.toLocaleString()}</td>
                      <td style={{ padding: "10px", textAlign: "right", color: r.rate > 40 ? "#22c55e" : r.rate > 30 ? "#3b82f6" : "#f59e0b", fontWeight: 700 }}>{r.rate}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* EARLY WARNING TAB */}
        {activeTab === "early warning" && (
          <div style={{ background: "#0a1628", border: "1px solid #1e3a5f", borderRadius: 10, padding: "24px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <div>
                <div style={{ fontSize: 11, color: "#475569", letterSpacing: 2, textTransform: "uppercase" }}>Early Warning — Loan-Level Risk Feed</div>
                <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>HIGH + CRITICAL tier accounts sorted by AI risk score · Updated hourly</div>
              </div>
              <div style={{ display: "flex", gap: 10 }}>
                {["All", "CRITICAL", "HIGH"].map(f => (
                  <button key={f} style={{ padding: "6px 14px", fontSize: 11, background: f === "All" ? "#1e3a5f" : "none", border: "1px solid #1e3a5f", borderRadius: 6, color: "#94a3b8", cursor: "pointer", fontFamily: "inherit", letterSpacing: 1 }}>{f}</button>
                ))}
              </div>
            </div>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
              <thead>
                <tr style={{ borderBottom: "1px solid #1e3a5f" }}>
                  {["Loan ID", "Borrower", "Amount", "Channel", "Risk Score", "Tier", "DPD", "DTP Trend", "Next Due", "Recommended Action"].map(h => (
                    <th key={h} style={{ textAlign: "left", padding: "8px 12px", fontSize: 10, color: "#475569", letterSpacing: 1, textTransform: "uppercase", fontWeight: 500 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {earlyWarningLoans.map((r, i) => (
                  <tr key={i} style={{ borderBottom: "1px solid #0f1e35", transition: "background 0.15s" }}
                    onMouseEnter={e => e.currentTarget.style.background = "#0f1e35"}
                    onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
                    <td style={{ padding: "12px", color: "#3b82f6", fontWeight: 600 }}>{r.id}</td>
                    <td style={{ padding: "12px", color: "#94a3b8" }}>{r.name}</td>
                    <td style={{ padding: "12px", color: "#94a3b8" }}>${r.amount.toLocaleString()}</td>
                    <td style={{ padding: "12px" }}>
                      <span style={{ fontSize: 10, padding: "2px 8px", borderRadius: 4, background: r.channel === "Online" ? "#1e3a5f" : "#1a2f1a", color: r.channel === "Online" ? "#3b82f6" : "#22c55e", letterSpacing: 1 }}>{r.channel}</span>
                    </td>
                    <td style={{ padding: "12px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <div style={{ flex: 1, height: 4, background: "#1e3a5f", borderRadius: 99 }}>
                          <div style={{ width: `${r.score}%`, height: "100%", background: tierColors[r.tier], borderRadius: 99 }} />
                        </div>
                        <span style={{ color: tierColors[r.tier], fontWeight: 700, fontSize: 13 }}>{r.score}</span>
                      </div>
                    </td>
                    <td style={{ padding: "12px" }}><Badge tier={r.tier} /></td>
                    <td style={{ padding: "12px", color: r.daysPastDue > 0 ? "#ef4444" : "#64748b" }}>{r.daysPastDue > 0 ? `${r.daysPastDue}d` : "—"}</td>
                    <td style={{ padding: "12px", color: r.dtpTrend.includes("↑↑") ? "#ef4444" : r.dtpTrend.includes("↑") ? "#f97316" : "#64748b", fontSize: 16 }}>{r.dtpTrend}</td>
                    <td style={{ padding: "12px", color: "#64748b" }}>{r.nextDue}</td>
                    <td style={{ padding: "12px" }}>
                      <button style={{ padding: "5px 12px", fontSize: 11, background: "none", border: `1px solid ${tierColors[r.tier]}66`, borderRadius: 6, color: tierColors[r.tier], cursor: "pointer", fontFamily: "inherit", letterSpacing: 0.5 }}>
                        {r.recommended} →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Footer */}
        <div style={{ marginTop: 24, display: "flex", justifyContent: "space-between", fontSize: 10, color: "#334155" }}>
          <span>MODEL: XGBoost Ensemble v2.3 · AUC-ROC: 0.812 · Last retrained: Feb 15 2025</span>
          <span>Synthetic data for demonstration purposes · © 2025 AI Lab</span>
        </div>
      </div>
    </div>
  );
}
