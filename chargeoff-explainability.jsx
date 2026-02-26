import { useState } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, RadarChart, Radar, PolarGrid,
  PolarAngleAxis, PolarRadiusAxis
} from "recharts";

// ─── Color System ─────────────────────────────────────────────────────────────
const C = {
  bg: "#07090f",
  surface: "#0d1117",
  surfaceHover: "#111827",
  border: "#1c2a3a",
  borderBright: "#2a3f5f",
  text: "#c9d1d9",
  textMuted: "#6e7f94",
  textDim: "#374151",
  blue: "#58a6ff",
  blueD: "#1f4f8a",
  green: "#3fb950",
  greenD: "#1a3f20",
  yellow: "#d29922",
  yellowD: "#3d2c00",
  orange: "#f0883e",
  orangeD: "#4a2000",
  red: "#f85149",
  redD: "#4a1111",
  purple: "#bc8cff",
  purpleD: "#2d1a4a",
  teal: "#39d353",
};

// ─── Feature Registry ─────────────────────────────────────────────────────────
const FEATURE_CATEGORIES = [
  {
    id: "labor",
    label: "Labor Market",
    icon: "◈",
    color: C.blue,
    colorD: C.blueD,
    features: [
      { id: "local_unemployment", label: "Local Unemployment Rate (County/MSA)", weight: 18, source: "BLS API", status: "live", freq: "Monthly", type: "numeric", enabled: true, description: "County-level unemployment rate matched to borrower zip code. Delta (MoM change) carries strong leading signal." },
      { id: "jobless_claims", label: "Initial Jobless Claims (State)", weight: 14, source: "DOL API", status: "live", freq: "Weekly", type: "numeric", enabled: true, description: "Weekly state-level unemployment filings. Leads unemployment rate by 3-4 weeks — critical for 30-day delinquency prediction." },
      { id: "wage_growth_sector", label: "Wage Growth by Sector", weight: 9, source: "BLS CES", status: "manual", freq: "Monthly", type: "numeric", enabled: false, description: "Sector-specific wage trends for retail, food service, transport — borrower-prevalent industries." },
      { id: "gig_activity", label: "Gig Economy Activity Index", weight: 7, source: "Indeed API", status: "pending", freq: "Weekly", type: "index", enabled: false, description: "Hiring activity index for gig/contract roles. Proxy for income volatility in under-banked borrower segments." },
    ]
  },
  {
    id: "consumer",
    label: "Consumer Financial Stress",
    icon: "◉",
    color: C.yellow,
    colorD: C.yellowD,
    features: [
      { id: "bank_balance_trend", label: "Bank Account Balance Trend (Plaid)", weight: 22, source: "Plaid API", status: "live", freq: "Daily", type: "numeric", enabled: true, description: "Average daily balance 60-day rolling trend for linked accounts. Most powerful pre-default signal — leads missed payments by 2-4 weeks." },
      { id: "overdraft_freq", label: "Overdraft Frequency", weight: 16, source: "Plaid API", status: "live", freq: "Daily", type: "count", enabled: true, description: "Number of overdraft events in trailing 30/60/90 days from linked bank account." },
      { id: "credit_util_trend", label: "Credit Utilization Trend (Bureau)", weight: 13, source: "Experian Soft Pull", status: "live", freq: "60-day pull", type: "percent", enabled: true, description: "Cross-bureau utilization trajectory — rising toward 90%+ is a strong deterioration signal even when loan is current." },
      { id: "payday_activity", label: "Payday/BNPL Loan Activity", weight: 11, source: "Bureau + Alt Data", status: "pending", freq: "Monthly", type: "boolean", enabled: false, description: "Presence of payday loan tradelines or BNPL originations after your loan origination — strong debt-stacking signal." },
      { id: "cc_delinquency_index", label: "Regional CC Delinquency Index", weight: 8, source: "Federal Reserve", status: "manual", freq: "Quarterly", type: "index", enabled: false, description: "Credit card delinquency rates at state level. Sub-prime borrower defaults lag this index by ~45 days." },
    ]
  },
  {
    id: "cpi",
    label: "Cost of Living & Inflation",
    icon: "◆",
    color: C.orange,
    colorD: C.orangeD,
    features: [
      { id: "gas_prices", label: "Regional Gas Prices (EIA)", weight: 12, source: "EIA API", status: "live", freq: "Weekly", type: "numeric", enabled: true, description: "State-level weekly gas prices from Energy Information Administration. Regressive cost that directly compresses borrower disposable income." },
      { id: "food_cpi", label: "Food-at-Home CPI Sub-Index", weight: 10, source: "BLS CPI API", status: "live", freq: "Monthly", type: "index", enabled: true, description: "Food inflation specifically — more relevant than headline CPI for sub-prime borrowers whose food share of wallet is larger." },
      { id: "utility_arrears", label: "Utility Arrears / Disconnection Rate", weight: 8, source: "State PUC Reports", status: "manual", freq: "Quarterly", type: "rate", enabled: false, description: "Published by state utility commissions. Rising disconnections signal household financial distress ahead of loan delinquency." },
      { id: "shelter_inflation", label: "Shelter / Rent Inflation (Zillow)", weight: 9, source: "Zillow API", status: "pending", freq: "Monthly", type: "percent", enabled: false, description: "Metro-level rent growth index. Borrowers in high rent-stress markets show 15-20% higher default rates controlling for other factors." },
    ]
  },
  {
    id: "geographic",
    label: "Geographic & Demographic",
    icon: "◐",
    color: C.purple,
    colorD: C.purpleD,
    features: [
      { id: "local_poverty_rate", label: "Zip-Level Poverty Rate (Census)", weight: 11, source: "Census ACS API", status: "live", freq: "Annual", type: "percent", enabled: true, description: "American Community Survey 5-year estimates. Structural poverty vs cyclical stress requires different model calibration." },
      { id: "employer_concentration", label: "Employer Concentration Risk", weight: 7, source: "BLS QCEW", status: "manual", freq: "Quarterly", type: "index", enabled: false, description: "HHI of employment by industry in retail location market. High concentration = correlated default risk from single employer shock." },
      { id: "fema_disaster_flag", label: "FEMA Disaster Declaration Flag", weight: 15, source: "FEMA API", status: "live", freq: "Real-time", type: "boolean", enabled: true, description: "Active FEMA disaster declaration in borrower county within 90-day window. Triggers cure rate adjustment in affected geographies." },
      { id: "housing_price_index", label: "Home Price Index (FHFA/Zillow)", weight: 6, source: "FHFA API", status: "pending", freq: "Monthly", type: "index", enabled: false, description: "Metro-level HPI. Falling home values signal negative wealth effect that increases financial stress for renters and owners alike." },
    ]
  },
  {
    id: "macro",
    label: "Macro Scenarios",
    icon: "◎",
    color: C.red,
    colorD: C.redD,
    features: [
      { id: "fed_funds_rate", label: "Federal Funds Rate", weight: 6, source: "FRED API", status: "live", freq: "Per meeting", type: "numeric", enabled: true, description: "Rate environment affects borrower cost of any variable rate debt and broader consumer credit availability." },
      { id: "recession_probability", label: "Recession Probability Index", weight: 9, source: "NY Fed / FRED", status: "live", freq: "Monthly", type: "probability", enabled: true, description: "12-month recession probability from NY Fed yield curve model. Scenario weight adjustment factor for portfolio stress testing." },
      { id: "consumer_confidence", label: "Consumer Confidence Index (Conference Board)", weight: 7, source: "Conference Board", status: "manual", freq: "Monthly", type: "index", enabled: false, description: "Leading indicator of consumer spending and financial behavior. Sub-prime borrowers are disproportionately sensitive to sentiment shifts." },
    ]
  }
];

// ─── Synthetic Loan for Explainability ────────────────────────────────────────
const LOAN_PROFILES = [
  {
    id: "LN-88421", name: "J. Ramirez", score: 91, tier: "CRITICAL", amount: 1600, channel: "Retail",
    shapValues: [
      { feature: "Bank Balance Trend (↓32% 60d)", value: 24.1, dir: "risk", category: "Consumer Financial Stress" },
      { feature: "Local Unemployment Rate (8.9%↑)", value: 18.7, dir: "risk", category: "Labor Market" },
      { feature: "Overdraft Frequency (4 in 30d)", value: 14.2, dir: "risk", category: "Consumer Financial Stress" },
      { feature: "Payment DTP Trend (↑↑)", value: 11.8, dir: "risk", category: "Internal Behavior" },
      { feature: "FEMA Disaster Flag (Active)", value: 8.3, dir: "risk", category: "Geographic" },
      { feature: "Gas Price Shock (+18% MoM)", value: 6.9, dir: "risk", category: "Cost of Living" },
      { feature: "Credit Util. (87% → 94%)", value: 5.1, dir: "risk", category: "Consumer Financial Stress" },
      { feature: "Loan-to-Income Ratio (0.42)", value: -4.2, dir: "protective", category: "Internal" },
      { feature: "Previous On-Time Payments (8)", value: -5.8, dir: "protective", category: "Internal Behavior" },
      { feature: "Employment Tenure (2.1 yrs)", value: -3.1, dir: "protective", category: "Labor Market" },
    ]
  },
  {
    id: "LN-72194", name: "M. Okafor", score: 84, tier: "CRITICAL", amount: 1400, channel: "Online",
    shapValues: [
      { feature: "Days Past Due (12)", value: 21.3, dir: "risk", category: "Internal Behavior" },
      { feature: "Payday Loan Activity (Detected)", value: 17.4, dir: "risk", category: "Consumer Financial Stress" },
      { feature: "CC Utilization Trend (71→89%)", value: 13.2, dir: "risk", category: "Consumer Financial Stress" },
      { feature: "Jobless Claims Spike (State +22%)", value: 10.1, dir: "risk", category: "Labor Market" },
      { feature: "Food CPI Index (Regional High)", value: 7.8, dir: "risk", category: "Cost of Living" },
      { feature: "Inquiry Velocity (3 in 60d)", value: 6.3, dir: "risk", category: "Internal Behavior" },
      { feature: "Bank Balance Trend (↓18% 60d)", value: 9.2, dir: "risk", category: "Consumer Financial Stress" },
      { feature: "Zip Poverty Rate (28.4%)", value: -3.4, dir: "protective", category: "Geographic" },
      { feature: "Prior Loan Completed", value: -7.2, dir: "protective", category: "Internal" },
    ]
  },
  {
    id: "LN-55033", name: "T. Nguyen", score: 78, tier: "HIGH", amount: 2000, channel: "Online",
    shapValues: [
      { feature: "Bank Balance Trend (↓14% 60d)", value: 12.4, dir: "risk", category: "Consumer Financial Stress" },
      { feature: "Shelter Inflation (Metro +9.2%)", value: 10.8, dir: "risk", category: "Cost of Living" },
      { feature: "DTP Trend Increasing", value: 9.1, dir: "risk", category: "Internal Behavior" },
      { feature: "Wage Growth Sector (↓ Food Svc)", value: 8.3, dir: "risk", category: "Labor Market" },
      { feature: "Loan Amount ($2,000 — upper band)", value: 6.7, dir: "risk", category: "Internal" },
      { feature: "Regional Recession Prob (31%)", value: 5.2, dir: "risk", category: "Macro" },
      { feature: "Employment (Full-time Stable)", value: -9.4, dir: "protective", category: "Labor Market" },
      { feature: "Credit Util (52% stable)", value: -8.1, dir: "protective", category: "Consumer Financial Stress" },
      { feature: "No Prior Delinquency", value: -6.3, dir: "protective", category: "Internal Behavior" },
    ]
  }
];

// ─── Status Badge ─────────────────────────────────────────────────────────────
function StatusPill({ status }) {
  const map = {
    live: { bg: C.greenD, color: C.green, label: "● LIVE" },
    manual: { bg: C.yellowD, color: C.yellow, label: "◐ MANUAL" },
    pending: { bg: C.blueD, color: C.blue, label: "○ PENDING" },
  };
  const s = map[status];
  return (
    <span style={{ background: s.bg, color: s.color, fontSize: 9, padding: "2px 7px", borderRadius: 4, letterSpacing: 1.2, fontWeight: 700, whiteSpace: "nowrap" }}>
      {s.label}
    </span>
  );
}

function TierBadge({ tier }) {
  const map = { CRITICAL: [C.redD, C.red], HIGH: [C.orangeD, C.orange], ELEVATED: [C.yellowD, C.yellow], LOW: [C.greenD, C.green] };
  const [bg, color] = map[tier] || [C.blueD, C.blue];
  return <span style={{ background: bg, color, fontSize: 10, padding: "2px 8px", borderRadius: 4, letterSpacing: 1, fontWeight: 700 }}>{tier}</span>;
}

// ─── Feature Toggle Row ───────────────────────────────────────────────────────
function FeatureRow({ feature, color, onToggle, onWeightChange }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div style={{ border: `1px solid ${feature.enabled ? color + "33" : C.border}`, borderRadius: 8, marginBottom: 6, overflow: "hidden", transition: "border-color 0.2s" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 14px", background: feature.enabled ? color + "08" : "transparent", cursor: "pointer" }}
        onClick={() => setExpanded(!expanded)}>
        {/* Toggle */}
        <div onClick={e => { e.stopPropagation(); onToggle(feature.id); }}
          style={{ width: 32, height: 18, borderRadius: 99, background: feature.enabled ? color : C.border, position: "relative", cursor: "pointer", flexShrink: 0, transition: "background 0.2s" }}>
          <div style={{ position: "absolute", top: 2, left: feature.enabled ? 16 : 2, width: 14, height: 14, borderRadius: "50%", background: "#fff", transition: "left 0.2s" }} />
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 12, color: feature.enabled ? C.text : C.textMuted, fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{feature.label}</div>
          <div style={{ fontSize: 10, color: C.textDim, marginTop: 2 }}>{feature.source} · {feature.freq}</div>
        </div>

        <StatusPill status={feature.status} />

        <div style={{ textAlign: "right", flexShrink: 0 }}>
          <div style={{ fontSize: 11, color: feature.enabled ? color : C.textDim, fontWeight: 700 }}>W: {feature.weight}</div>
          <div style={{ fontSize: 9, color: C.textDim }}>weight</div>
        </div>

        <span style={{ color: C.textDim, fontSize: 10, marginLeft: 4 }}>{expanded ? "▲" : "▼"}</span>
      </div>

      {expanded && (
        <div style={{ padding: "12px 14px", background: C.surface, borderTop: `1px solid ${C.border}` }}>
          <p style={{ fontSize: 11, color: C.textMuted, lineHeight: 1.6, marginBottom: 12 }}>{feature.description}</p>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 10, color: C.textDim }}>Model Weight:</span>
            <input type="range" min={1} max={30} value={feature.weight}
              onChange={e => onWeightChange(feature.id, parseInt(e.target.value))}
              style={{ flex: 1, accentColor: color }} />
            <span style={{ fontSize: 12, color, fontWeight: 700, width: 24 }}>{feature.weight}</span>
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
            <span style={{ fontSize: 10, color: C.textDim }}>Type:</span>
            <span style={{ fontSize: 10, color: C.blue, background: C.blueD, padding: "1px 8px", borderRadius: 4 }}>{feature.type}</span>
            <span style={{ fontSize: 10, color: C.textDim }}>Freq:</span>
            <span style={{ fontSize: 10, color: C.purple, background: C.purpleD, padding: "1px 8px", borderRadius: 4 }}>{feature.freq}</span>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── SHAP Waterfall Chart ─────────────────────────────────────────────────────
function ShapWaterfall({ data, baseScore }) {
  const sorted = [...data].sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
  const maxAbs = Math.max(...sorted.map(d => Math.abs(d.value)));

  return (
    <div>
      {sorted.map((d, i) => {
        const pct = (Math.abs(d.value) / maxAbs) * 100;
        const color = d.dir === "risk" ? C.red : C.green;
        const bg = d.dir === "risk" ? C.redD : C.greenD;
        return (
          <div key={i} style={{ marginBottom: 8 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
              <span style={{ fontSize: 11, color: C.textMuted, flex: 1, paddingRight: 8 }}>{d.feature}</span>
              <span style={{ fontSize: 10, color: C.textDim, marginRight: 8 }}>{d.category}</span>
              <span style={{ fontSize: 12, fontWeight: 700, color, width: 48, textAlign: "right" }}>
                {d.dir === "risk" ? "+" : ""}{d.value.toFixed(1)}
              </span>
            </div>
            <div style={{ height: 6, background: C.border, borderRadius: 99, position: "relative" }}>
              <div style={{ position: "absolute", [d.dir === "risk" ? "left" : "right"]: 0, width: `${pct}%`, height: "100%", background: color, borderRadius: 99, opacity: 0.8 }} />
            </div>
          </div>
        );
      })}
      <div style={{ marginTop: 16, padding: "10px 14px", background: C.surface, borderRadius: 8, border: `1px solid ${C.border}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: 11, color: C.textMuted }}>Base model score (population average)</span>
        <span style={{ fontSize: 13, color: C.blue, fontWeight: 700 }}>{baseScore}</span>
      </div>
    </div>
  );
}

// ─── Macro Scenario Builder ───────────────────────────────────────────────────
const SCENARIOS = {
  base: { label: "Base Case", color: C.blue, adjustments: { chargeOff: 0, curveShift: 0 } },
  mild: { label: "Mild Stress", color: C.yellow, adjustments: { chargeOff: 1.8, curveShift: 0.15 } },
  severe: { label: "Severe Stress", color: C.red, adjustments: { chargeOff: 5.4, curveShift: 0.42 } },
};

const MACRO_SLIDERS = [
  { id: "unemployment_delta", label: "Unemployment Rate Change", unit: "pp", min: -2, max: 5, base: 0, mild: 0.9, severe: 3.2 },
  { id: "cpi_food", label: "Food CPI (YoY %)", unit: "%", min: 0, max: 12, base: 2.8, mild: 5.1, severe: 8.4 },
  { id: "gas_price_delta", label: "Gas Price Change", unit: "%", min: -20, max: 50, base: 2, mild: 14, severe: 32 },
  { id: "recession_prob", label: "Recession Probability", unit: "%", min: 0, max: 85, base: 18, mild: 38, severe: 72 },
  { id: "cc_delinquency", label: "CC Delinquency Rate", unit: "%", min: 2, max: 12, base: 3.2, mild: 5.1, severe: 8.9 },
];

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [activeTab, setActiveTab] = useState("features");
  const [categories, setCategories] = useState(FEATURE_CATEGORIES);
  const [expandedCat, setExpandedCat] = useState("labor");
  const [selectedLoan, setSelectedLoan] = useState(LOAN_PROFILES[0]);
  const [activeScenario, setActiveScenario] = useState("base");
  const [macroValues, setMacroValues] = useState(
    Object.fromEntries(MACRO_SLIDERS.map(s => [s.id, s.base]))
  );

  const handleToggle = (catId, featId) => {
    setCategories(cats => cats.map(cat =>
      cat.id !== catId ? cat : {
        ...cat,
        features: cat.features.map(f => f.id === featId ? { ...f, enabled: !f.enabled } : f)
      }
    ));
  };

  const handleWeight = (catId, featId, val) => {
    setCategories(cats => cats.map(cat =>
      cat.id !== catId ? cat : {
        ...cat,
        features: cat.features.map(f => f.id === featId ? { ...f, weight: val } : f)
      }
    ));
  };

  const applyScenario = (scenarioKey) => {
    setActiveScenario(scenarioKey);
    const newVals = {};
    MACRO_SLIDERS.forEach(s => { newVals[s.id] = s[scenarioKey] ?? s.base; });
    setMacroValues(newVals);
  };

  const enabledCount = categories.reduce((acc, cat) => acc + cat.features.filter(f => f.enabled).length, 0);
  const totalCount = categories.reduce((acc, cat) => acc + cat.features.length, 0);
  const liveCount = categories.reduce((acc, cat) => acc + cat.features.filter(f => f.status === "live" && f.enabled).length, 0);

  const tabs = [
    { id: "features", label: "Feature Registry" },
    { id: "scenarios", label: "Macro Scenarios" },
    { id: "explainability", label: "Score Explainability" },
    { id: "radar", label: "Risk Factor Radar" },
  ];

  // Radar data from enabled features
  const radarData = categories.map(cat => ({
    category: cat.label.split(" ")[0],
    enabled: cat.features.filter(f => f.enabled).reduce((a, f) => a + f.weight, 0),
    total: cat.features.reduce((a, f) => a + f.weight, 0),
  }));

  const scenario = SCENARIOS[activeScenario];

  return (
    <div style={{ fontFamily: "'JetBrains Mono', 'Fira Code', 'Courier New', monospace", background: C.bg, minHeight: "100vh", color: C.text }}>

      {/* Header */}
      <div style={{ background: C.surface, borderBottom: `1px solid ${C.border}`, padding: "14px 28px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ width: 10, height: 10, borderRadius: "50%", background: C.green, boxShadow: `0 0 10px ${C.green}` }} />
          <span style={{ color: C.green, fontSize: 10, letterSpacing: 3, textTransform: "uppercase" }}>Model Active</span>
          <div style={{ width: 1, height: 20, background: C.border }} />
          <span style={{ color: C.blue, fontSize: 14, fontWeight: 700, letterSpacing: 1.5 }}>FEATURE ENGINE & EXPLAINABILITY</span>
        </div>
        <div style={{ display: "flex", gap: 20, fontSize: 11, color: C.textMuted }}>
          <span>Features Active: <strong style={{ color: C.green }}>{enabledCount}/{totalCount}</strong></span>
          <span>Live Feeds: <strong style={{ color: C.green }}>{liveCount}</strong></span>
          <span>Model: <strong style={{ color: C.blue }}>XGBoost v2.3</strong></span>
          <span>AUC-ROC: <strong style={{ color: C.yellow }}>0.812</strong></span>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ background: C.surface, borderBottom: `1px solid ${C.border}`, padding: "0 28px", display: "flex" }}>
        {tabs.map(t => (
          <button key={t.id} onClick={() => setActiveTab(t.id)}
            style={{ padding: "11px 18px", fontSize: 10, letterSpacing: 2, textTransform: "uppercase", background: "none", border: "none", cursor: "pointer", fontFamily: "inherit", color: activeTab === t.id ? C.blue : C.textMuted, borderBottom: activeTab === t.id ? `2px solid ${C.blue}` : "2px solid transparent", transition: "color 0.2s" }}>
            {t.label}
          </button>
        ))}
      </div>

      <div style={{ padding: "24px 28px", maxWidth: 1400, margin: "0 auto" }}>

        {/* ── FEATURE REGISTRY TAB ── */}
        {activeTab === "features" && (
          <div style={{ display: "grid", gridTemplateColumns: "280px 1fr", gap: 20 }}>

            {/* Category Sidebar */}
            <div>
              <div style={{ fontSize: 10, color: C.textDim, letterSpacing: 2, textTransform: "uppercase", marginBottom: 12 }}>Categories</div>
              {categories.map(cat => {
                const catEnabled = cat.features.filter(f => f.enabled).length;
                return (
                  <div key={cat.id} onClick={() => setExpandedCat(cat.id)}
                    style={{ padding: "12px 16px", borderRadius: 8, marginBottom: 6, cursor: "pointer", background: expandedCat === cat.id ? cat.color + "15" : C.surface, border: `1px solid ${expandedCat === cat.id ? cat.color + "44" : C.border}`, transition: "all 0.2s" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{ color: cat.color, fontSize: 14 }}>{cat.icon}</span>
                        <span style={{ fontSize: 12, color: expandedCat === cat.id ? C.text : C.textMuted }}>{cat.label}</span>
                      </div>
                      <span style={{ fontSize: 11, color: cat.color, fontWeight: 700 }}>{catEnabled}/{cat.features.length}</span>
                    </div>
                    <div style={{ marginTop: 8, height: 3, background: C.border, borderRadius: 99 }}>
                      <div style={{ width: `${(catEnabled / cat.features.length) * 100}%`, height: "100%", background: cat.color, borderRadius: 99, transition: "width 0.3s" }} />
                    </div>
                  </div>
                );
              })}

              {/* Summary Card */}
              <div style={{ marginTop: 16, padding: "16px", background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8 }}>
                <div style={{ fontSize: 10, color: C.textDim, letterSpacing: 2, marginBottom: 12 }}>DATA SOURCE STATUS</div>
                {[
                  { status: "live", label: "Live API Feeds", color: C.green },
                  { status: "manual", label: "Manual Upload", color: C.yellow },
                  { status: "pending", label: "Integration Pending", color: C.blue },
                ].map(({ status, label, color }) => {
                  const count = categories.reduce((a, c) => a + c.features.filter(f => f.status === status).length, 0);
                  return (
                    <div key={status} style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                      <span style={{ fontSize: 11, color: C.textMuted }}>{label}</span>
                      <span style={{ fontSize: 12, fontWeight: 700, color }}>{count}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Feature List */}
            <div>
              {categories.filter(c => c.id === expandedCat).map(cat => (
                <div key={cat.id}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                    <div>
                      <div style={{ fontSize: 14, color: cat.color, fontWeight: 700, letterSpacing: 1 }}>{cat.icon} {cat.label}</div>
                      <div style={{ fontSize: 11, color: C.textMuted, marginTop: 4 }}>Toggle features on/off · adjust model weights · view data source details</div>
                    </div>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button onClick={() => setCategories(cats => cats.map(c => c.id !== cat.id ? c : { ...c, features: c.features.map(f => ({ ...f, enabled: true })) }))}
                        style={{ padding: "6px 12px", fontSize: 10, letterSpacing: 1, background: cat.colorD, border: `1px solid ${cat.color}44`, borderRadius: 6, color: cat.color, cursor: "pointer", fontFamily: "inherit" }}>
                        ENABLE ALL
                      </button>
                      <button onClick={() => setCategories(cats => cats.map(c => c.id !== cat.id ? c : { ...c, features: c.features.map(f => ({ ...f, enabled: false })) }))}
                        style={{ padding: "6px 12px", fontSize: 10, letterSpacing: 1, background: "none", border: `1px solid ${C.border}`, borderRadius: 6, color: C.textMuted, cursor: "pointer", fontFamily: "inherit" }}>
                        DISABLE ALL
                      </button>
                    </div>
                  </div>
                  {cat.features.map(f => (
                    <FeatureRow key={f.id} feature={f} color={cat.color}
                      onToggle={fid => handleToggle(cat.id, fid)}
                      onWeightChange={(fid, val) => handleWeight(cat.id, fid, val)} />
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── MACRO SCENARIOS TAB ── */}
        {activeTab === "scenarios" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1.4fr", gap: 20 }}>

            {/* Scenario Selector */}
            <div>
              <div style={{ fontSize: 10, color: C.textDim, letterSpacing: 2, textTransform: "uppercase", marginBottom: 14 }}>Scenario Presets</div>
              {Object.entries(SCENARIOS).map(([key, sc]) => (
                <div key={key} onClick={() => applyScenario(key)}
                  style={{ padding: "16px 20px", borderRadius: 10, marginBottom: 10, cursor: "pointer", background: activeScenario === key ? sc.color + "15" : C.surface, border: `2px solid ${activeScenario === key ? sc.color : C.border}`, transition: "all 0.2s" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: 14, fontWeight: 700, color: activeScenario === key ? sc.color : C.textMuted }}>{sc.label}</span>
                    {activeScenario === key && <span style={{ fontSize: 10, color: sc.color, letterSpacing: 1 }}>● ACTIVE</span>}
                  </div>
                  {key !== "base" && (
                    <div style={{ fontSize: 11, color: C.textMuted, marginTop: 6 }}>
                      Charge-off adj: <span style={{ color: sc.color, fontWeight: 700 }}>+{SCENARIOS[key].adjustments.chargeOff}pp</span>
                    </div>
                  )}
                </div>
              ))}

              {/* Impact Card */}
              <div style={{ marginTop: 16, padding: "18px 20px", background: C.surface, border: `1px solid ${scenario.color}33`, borderRadius: 10 }}>
                <div style={{ fontSize: 10, color: C.textDim, letterSpacing: 2, marginBottom: 14 }}>SCENARIO IMPACT ON PORTFOLIO</div>
                {[
                  { label: "Charge-Off Rate", base: "9.8%", adj: `${(9.8 + scenario.adjustments.chargeOff).toFixed(1)}%`, color: scenario.color },
                  { label: "At-Risk Balance", base: "$12.1M", adj: `$${(12.1 * (1 + scenario.adjustments.curveShift)).toFixed(1)}M`, color: scenario.color },
                  { label: "Expected Charge-Off $", base: "$7.5M", adj: `$${(7.5 * (1 + scenario.adjustments.curveShift + scenario.adjustments.chargeOff * 0.08)).toFixed(1)}M`, color: scenario.color },
                ].map((item, i) => (
                  <div key={i} style={{ marginBottom: 12 }}>
                    <div style={{ fontSize: 10, color: C.textDim, marginBottom: 4 }}>{item.label}</div>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <span style={{ fontSize: 13, color: C.textMuted }}>{item.base}</span>
                      <span style={{ color: C.textDim }}>→</span>
                      <span style={{ fontSize: 16, fontWeight: 700, color: item.color }}>{item.adj}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Macro Sliders */}
            <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 10, padding: "24px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
                <div>
                  <div style={{ fontSize: 12, color: scenario.color, fontWeight: 700, letterSpacing: 1 }}>{scenario.label} — Macro Parameters</div>
                  <div style={{ fontSize: 11, color: C.textMuted, marginTop: 4 }}>Adjust individual macro inputs to create custom scenario</div>
                </div>
                <button onClick={() => applyScenario("base")}
                  style={{ padding: "6px 14px", fontSize: 10, background: "none", border: `1px solid ${C.border}`, borderRadius: 6, color: C.textMuted, cursor: "pointer", fontFamily: "inherit", letterSpacing: 1 }}>
                  RESET
                </button>
              </div>

              {MACRO_SLIDERS.map(s => {
                const val = macroValues[s.id];
                const pct = ((val - s.min) / (s.max - s.min)) * 100;
                const stressLevel = pct > 66 ? C.red : pct > 33 ? C.yellow : C.green;
                return (
                  <div key={s.id} style={{ marginBottom: 22 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                      <span style={{ fontSize: 12, color: C.textMuted }}>{s.label}</span>
                      <span style={{ fontSize: 14, fontWeight: 700, color: stressLevel }}>
                        {val > 0 && s.id.includes("delta") ? "+" : ""}{val}{s.unit}
                      </span>
                    </div>
                    <input type="range" min={s.min} max={s.max} step={0.1} value={val}
                      onChange={e => { setMacroValues(v => ({ ...v, [s.id]: parseFloat(e.target.value) })); setActiveScenario("custom"); }}
                      style={{ width: "100%", accentColor: stressLevel }} />
                    <div style={{ display: "flex", justifyContent: "space-between", marginTop: 3 }}>
                      <span style={{ fontSize: 9, color: C.textDim }}>{s.min}{s.unit}</span>
                      <div style={{ display: "flex", gap: 12 }}>
                        {["base", "mild", "severe"].map(sc => (
                          <span key={sc} style={{ fontSize: 9, color: C.textDim, cursor: "pointer" }}
                            onClick={() => setMacroValues(v => ({ ...v, [s.id]: s[sc] ?? s.base }))}>
                            {sc}: <span style={{ color: SCENARIOS[sc]?.color || C.blue }}>{s[sc] ?? s.base}{s.unit}</span>
                          </span>
                        ))}
                      </div>
                      <span style={{ fontSize: 9, color: C.textDim }}>{s.max}{s.unit}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── EXPLAINABILITY TAB ── */}
        {activeTab === "explainability" && (
          <div style={{ display: "grid", gridTemplateColumns: "260px 1fr", gap: 20 }}>

            {/* Loan Selector */}
            <div>
              <div style={{ fontSize: 10, color: C.textDim, letterSpacing: 2, textTransform: "uppercase", marginBottom: 12 }}>Select Loan</div>
              {LOAN_PROFILES.map(loan => (
                <div key={loan.id} onClick={() => setSelectedLoan(loan)}
                  style={{ padding: "14px 16px", borderRadius: 8, marginBottom: 8, cursor: "pointer", background: selectedLoan.id === loan.id ? C.blueD : C.surface, border: `1px solid ${selectedLoan.id === loan.id ? C.blue : C.border}`, transition: "all 0.2s" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                    <div>
                      <div style={{ fontSize: 12, color: selectedLoan.id === loan.id ? C.blue : C.text, fontWeight: 700 }}>{loan.id}</div>
                      <div style={{ fontSize: 11, color: C.textMuted, marginTop: 2 }}>{loan.name}</div>
                    </div>
                    <TierBadge tier={loan.tier} />
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", marginTop: 10 }}>
                    <div style={{ height: 4, flex: 1, marginRight: 10, background: C.border, borderRadius: 99 }}>
                      <div style={{ width: `${loan.score}%`, height: "100%", background: loan.tier === "CRITICAL" ? C.red : C.orange, borderRadius: 99 }} />
                    </div>
                    <span style={{ fontSize: 13, fontWeight: 700, color: loan.tier === "CRITICAL" ? C.red : C.orange }}>{loan.score}</span>
                  </div>
                </div>
              ))}

              {/* Loan Detail Card */}
              <div style={{ marginTop: 12, padding: "16px", background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8 }}>
                <div style={{ fontSize: 10, color: C.textDim, letterSpacing: 2, marginBottom: 12 }}>LOAN DETAIL</div>
                {[
                  { label: "Loan Amount", value: `$${selectedLoan.amount.toLocaleString()}` },
                  { label: "Channel", value: selectedLoan.channel },
                  { label: "Risk Score", value: selectedLoan.score, color: selectedLoan.tier === "CRITICAL" ? C.red : C.orange },
                  { label: "Tier", value: selectedLoan.tier },
                ].map((item, i) => (
                  <div key={i} style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                    <span style={{ fontSize: 11, color: C.textMuted }}>{item.label}</span>
                    <span style={{ fontSize: 12, fontWeight: 600, color: item.color || C.text }}>{item.value}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* SHAP Explanation Panel */}
            <div>
              <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 10, padding: "24px", marginBottom: 16 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
                  <div>
                    <div style={{ fontSize: 14, color: C.text, fontWeight: 700 }}>Why did {selectedLoan.name} score {selectedLoan.score}?</div>
                    <div style={{ fontSize: 11, color: C.textMuted, marginTop: 4 }}>SHAP-style feature contribution breakdown · Larger bar = more impact on final score</div>
                  </div>
                  <TierBadge tier={selectedLoan.tier} />
                </div>

                <div style={{ display: "flex", gap: 16, marginTop: 16, marginBottom: 20, padding: "10px 16px", background: C.bg, borderRadius: 8, border: `1px solid ${C.border}` }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <div style={{ width: 24, height: 6, background: C.red, borderRadius: 99 }} />
                    <span style={{ fontSize: 11, color: C.textMuted }}>Risk-increasing factors</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <div style={{ width: 24, height: 6, background: C.green, borderRadius: 99 }} />
                    <span style={{ fontSize: 11, color: C.textMuted }}>Protective / risk-reducing factors</span>
                  </div>
                </div>

                <ShapWaterfall data={selectedLoan.shapValues} baseScore={42} />
              </div>

              {/* Natural Language Explanation */}
              <div style={{ background: C.blueD + "55", border: `1px solid ${C.blue}33`, borderRadius: 10, padding: "20px 24px" }}>
                <div style={{ fontSize: 10, color: C.blue, letterSpacing: 2, textTransform: "uppercase", marginBottom: 12 }}>◈ AI Narrative Explanation</div>
                <p style={{ fontSize: 13, color: C.textMuted, lineHeight: 1.7, margin: 0 }}>
                  <strong style={{ color: C.text }}>{selectedLoan.name} ({selectedLoan.id})</strong> received a{" "}
                  <strong style={{ color: selectedLoan.tier === "CRITICAL" ? C.red : C.orange }}>{selectedLoan.tier} risk score of {selectedLoan.score}</strong>{" "}
                  primarily driven by{" "}
                  <strong style={{ color: C.red }}>{selectedLoan.shapValues.filter(s => s.dir === "risk")[0]?.feature}</strong> and{" "}
                  <strong style={{ color: C.red }}>{selectedLoan.shapValues.filter(s => s.dir === "risk")[1]?.feature}</strong>.{" "}
                  These external macro signals compound the borrower's behavioral indicators, suggesting acute near-term cash flow pressure.{" "}
                  Protective factors including{" "}
                  <strong style={{ color: C.green }}>{selectedLoan.shapValues.filter(s => s.dir === "protective")[0]?.feature}</strong>{" "}
                  partially offset the risk but are insufficient to move the loan out of the{" "}
                  <strong style={{ color: selectedLoan.tier === "CRITICAL" ? C.red : C.orange }}>{selectedLoan.tier}</strong> tier.{" "}
                  Recommended immediate action: <strong style={{ color: C.yellow }}>proactive outreach with payment plan offer within 48 hours</strong>.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ── RADAR TAB ── */}
        {activeTab === "radar" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
            <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 10, padding: "24px" }}>
              <div style={{ fontSize: 11, color: C.textDim, letterSpacing: 2, textTransform: "uppercase", marginBottom: 4 }}>Active Feature Weight Radar</div>
              <div style={{ fontSize: 11, color: C.textMuted, marginBottom: 20 }}>Aggregate weight by category — enabled features only</div>
              <ResponsiveContainer width="100%" height={340}>
                <RadarChart data={radarData} margin={{ top: 20, right: 30, bottom: 20, left: 30 }}>
                  <PolarGrid stroke={C.border} />
                  <PolarAngleAxis dataKey="category" tick={{ fill: C.textMuted, fontSize: 11 }} />
                  <PolarRadiusAxis angle={30} domain={[0, 80]} tick={{ fill: C.textDim, fontSize: 9 }} />
                  <Radar name="Enabled Weight" dataKey="enabled" stroke={C.blue} fill={C.blue} fillOpacity={0.15} strokeWidth={2} />
                  <Radar name="Total Available" dataKey="total" stroke={C.border} fill="none" strokeDasharray="4 4" />
                  <Tooltip contentStyle={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 12 }} />
                </RadarChart>
              </ResponsiveContainer>
            </div>

            <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 10, padding: "24px" }}>
              <div style={{ fontSize: 11, color: C.textDim, letterSpacing: 2, textTransform: "uppercase", marginBottom: 4 }}>Feature Weight Distribution</div>
              <div style={{ fontSize: 11, color: C.textMuted, marginBottom: 20 }}>All enabled features ranked by model weight</div>
              <ResponsiveContainer width="100%" height={340}>
                <BarChart
                  data={categories.flatMap(cat => cat.features.filter(f => f.enabled).map(f => ({
                    name: f.label.length > 28 ? f.label.slice(0, 28) + "…" : f.label,
                    weight: f.weight,
                    color: cat.color,
                  }))).sort((a, b) => b.weight - a.weight)}
                  layout="vertical" margin={{ left: 10, right: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={C.border} horizontal={false} />
                  <XAxis type="number" tick={{ fill: C.textDim, fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" tick={{ fill: C.textMuted, fontSize: 9 }} axisLine={false} tickLine={false} width={200} />
                  <Tooltip contentStyle={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 12 }} />
                  <Bar dataKey="weight" radius={[0, 4, 4, 0]}>
                    {categories.flatMap(cat => cat.features.filter(f => f.enabled).map((f, i) => (
                      <Cell key={i} fill={cat.color} />
                    )))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Footer */}
        <div style={{ marginTop: 20, display: "flex", justifyContent: "space-between", fontSize: 10, color: C.textDim }}>
          <span>XGBoost Ensemble v2.3 · SHAP explainability · Retrained: Feb 15 2025</span>
          <span>Synthetic data — demonstration only · © 2025 Applied AI Lab</span>
        </div>
      </div>
    </div>
  );
}
