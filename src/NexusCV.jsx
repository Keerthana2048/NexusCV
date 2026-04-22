import { useState, useRef, useCallback } from "react";

// ─── Skill Database ───────────────────────────────────────────────────────────
const SKILL_DB = [
  "python","machine learning","data analysis","deep learning","computer vision",
  "neural networks","sql","git","github","linux","tensorflow","pytorch","opencv",
  "pandas","numpy","scikit-learn","matplotlib","fastapi","flask","statistics",
  "data science","react","javascript","typescript","node.js","express","mongodb",
  "postgresql","aws","docker","kubernetes","ci/cd","java","c++","c#","go","rust",
  "html","css","tailwind","vue","angular","graphql","rest api","redis","spark",
  "hadoop","tableau","power bi","excel","agile","scrum","nlp","llm","transformers",
  "langchain","streamlit","figma","communication","leadership","teamwork","problem solving",
  "next.js","redux","firebase","supabase","mysql","sqlite","django","spring boot",
  "tensorflow.js","opencv.js","bootstrap","sass","webpack","vite","jest","cypress"
];

function extractSkills(text) {
  const t = text.toLowerCase();
  return SKILL_DB.filter(skill => {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`\\b${escaped}\\b`).test(t);
  });
}

function calcScores(resumeText, matched, jdSkills) {
  const skillsScore = jdSkills.length ? (matched.length / jdSkills.length) * 100 : 0;
  const hasProject  = /project|developed|built|system|application|model/i.test(resumeText) ? 100 : 50;
  const hasExp      = /intern|experience|worked|collaborated|team/i.test(resumeText) ? 100 : 50;
  const hasNumbers  = /\d+%|\d+\+?/.test(resumeText) ? 100 : 60;
  const ats         = Math.min(100, skillsScore * 0.5 + hasProject * 0.2 + hasExp * 0.2 + hasNumbers * 0.1);
  const semantic    = Math.min(95, skillsScore * 0.7 + 20);
  const accuracy    = Math.min(100, skillsScore * 0.5 + ats * 0.3 + semantic * 0.2);
  const confidence  = Math.min(100, semantic * 0.6 + skillsScore * 0.4);
  return {
    skills:     Math.round(skillsScore),
    ats:        Math.round(ats),
    accuracy:   Math.round(accuracy),
    confidence: Math.round(confidence),
    projects:   hasProject,
    experience: hasExp,
  };
}

function gradeInfo(score) {
  if (score >= 90) return { grade: "A+", label: "Excellent Match",  color: "#10b981" };
  if (score >= 80) return { grade: "A",  label: "Strong Match",     color: "#3b82f6" };
  if (score >= 70) return { grade: "B",  label: "Good Match",       color: "#8b5cf6" };
  if (score >= 60) return { grade: "C",  label: "Moderate Match",   color: "#f59e0b" };
  return               { grade: "D",  label: "Needs Improvement", color: "#ef4444" };
}

async function readFileAsText(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result || "");
    reader.onerror = () => resolve("");
    reader.readAsText(file);
  });
}

// ─── Sub-components ───────────────────────────────────────────────────────────
function RadialGauge({ value, label, color, size = 120 }) {
  const r = 48, circ = 2 * Math.PI * r;
  const dash = (Math.min(value, 100) / 100) * circ;
  return (
    <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:8 }}>
      <svg width={size} height={size} viewBox="0 0 120 120">
        <circle cx="60" cy="60" r={r} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="10"/>
        <circle cx="60" cy="60" r={r} fill="none" stroke={color} strokeWidth="10"
          strokeDasharray={`${dash} ${circ}`} strokeLinecap="round"
          transform="rotate(-90 60 60)"
          style={{ transition:"stroke-dasharray 1.4s cubic-bezier(0.34,1.56,0.64,1)" }}/>
        <text x="60" y="57" textAnchor="middle" fill="white" fontSize="20" fontWeight="700" fontFamily="monospace">
          {Math.round(value)}
        </text>
        <text x="60" y="72" textAnchor="middle" fill="rgba(255,255,255,0.4)" fontSize="9">
          /100
        </text>
      </svg>
      <span style={{ fontSize:12, color:"rgba(255,255,255,0.55)", textAlign:"center", fontWeight:600, letterSpacing:"0.06em", textTransform:"uppercase" }}>
        {label}
      </span>
    </div>
  );
}

function ScoreBar({ label, value, color }) {
  return (
    <div style={{ marginBottom:16 }}>
      <div style={{ display:"flex", justifyContent:"space-between", marginBottom:6 }}>
        <span style={{ fontSize:13, color:"rgba(255,255,255,0.55)" }}>{label}</span>
        <span style={{ fontSize:13, fontWeight:700, color, fontFamily:"monospace" }}>{value}%</span>
      </div>
      <div style={{ height:6, background:"rgba(255,255,255,0.06)", borderRadius:3, overflow:"hidden" }}>
        <div style={{ height:"100%", width:`${value}%`, background:`linear-gradient(90deg,${color}70,${color})`,
          borderRadius:3, transition:"width 1.2s cubic-bezier(0.34,1.56,0.64,1)" }}/>
      </div>
    </div>
  );
}

function SkillPill({ skill, matched }) {
  return (
    <span style={{
      display:"inline-flex", alignItems:"center", gap:6, padding:"5px 12px",
      borderRadius:20, fontSize:12, fontWeight:600, fontFamily:"monospace",
      margin:"4px",
      background: matched ? "rgba(16,185,129,0.1)"  : "rgba(239,68,68,0.08)",
      border:     matched ? "1px solid rgba(16,185,129,0.3)" : "1px solid rgba(239,68,68,0.2)",
      color:      matched ? "#6ee7b7" : "rgba(255,255,255,0.35)",
      textDecoration: matched ? "none" : "line-through"
    }}>
      <span style={{ width:6, height:6, borderRadius:"50%",
        background: matched ? "#10b981" : "#ef4444",
        flexShrink:0, boxShadow: matched ? "0 0 6px #10b981" : "none"
      }}/>
      {skill}
    </span>
  );
}

function RadarChart({ scores }) {
  const labels = ["Skills","Projects","Experience","ATS","Accuracy","Confidence"];
  const vals   = [scores.skills, scores.projects, scores.experience, scores.ats, scores.accuracy, scores.confidence];
  const cx=150, cy=150, r=100, n=labels.length;
  const pts = vals.map((v,i) => {
    const a = (i/n)*2*Math.PI - Math.PI/2;
    const d = (Math.min(v,100)/100)*r;
    return [cx+d*Math.cos(a), cy+d*Math.sin(a)];
  });
  const grid = (f) => Array.from({length:n},(_,i)=>{
    const a=(i/n)*2*Math.PI-Math.PI/2;
    return `${cx+f*r*Math.cos(a)},${cy+f*r*Math.sin(a)}`;
  }).join(" ");
  return (
    <svg viewBox="0 0 300 300" style={{ width:"100%", maxWidth:280 }}>
      {[0.25,0.5,0.75,1].map((f,i)=>(
        <polygon key={i} points={grid(f)} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="1"/>
      ))}
      {Array.from({length:n},(_,i)=>{
        const a=(i/n)*2*Math.PI-Math.PI/2;
        return <line key={i} x1={cx} y1={cy} x2={cx+r*Math.cos(a)} y2={cy+r*Math.sin(a)} stroke="rgba(255,255,255,0.06)" strokeWidth="1"/>;
      })}
      <polygon points={pts.map(p=>p.join(",")).join(" ")} fill="rgba(139,92,246,0.18)" stroke="#8b5cf6" strokeWidth="2"/>
      {labels.map((lbl,i)=>{
        const a=(i/n)*2*Math.PI-Math.PI/2;
        return <text key={i} x={cx+(r+22)*Math.cos(a)} y={cy+(r+22)*Math.sin(a)}
          textAnchor="middle" dominantBaseline="middle" fill="rgba(255,255,255,0.45)" fontSize="11" fontFamily="system-ui">{lbl}</text>;
      })}
    </svg>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function NexusCV() {
  const [step,       setStep]       = useState("upload");  // upload | loading | result
  const [file,       setFile]       = useState(null);
  const [jd,         setJD]         = useState("");
  const [result,     setResult]     = useState(null);
  const [loadMsg,    setLoadMsg]    = useState("");
  const [error,      setError]      = useState("");
  const [dragOver,   setDragOver]   = useState(false);
  const [activeTab,  setActiveTab]  = useState("overview");
  const fileRef = useRef();

  const onDrop = useCallback((e) => {
    e.preventDefault(); setDragOver(false);
    const f = e.dataTransfer.files[0]; if (f) setFile(f);
  }, []);

  // ── Analyze ────────────────────────────────────────────────────────────────
  const analyze = async () => {
    if (!file || !jd.trim()) return;
    setError(""); setStep("loading");

    try {
      setLoadMsg("Reading your resume...");
      const resumeText = await readFileAsText(file);
      if (!resumeText.trim()) throw new Error("Could not read file. Please use a .txt or .docx file.");

      setLoadMsg("Matching skills & computing scores...");
      const resumeSkills = extractSkills(resumeText);
      const jdSkills     = extractSkills(jd);
      const matched      = resumeSkills.filter(s => jdSkills.includes(s));
      const missing      = jdSkills.filter(s => !resumeSkills.includes(s));
      const scores       = calcScores(resumeText, matched, jdSkills);
      const { grade, label: gradeLabel, color: gradeColor } = gradeInfo(scores.accuracy);

      setLoadMsg("Asking Gemini AI for recommendations...");

      const apiRes = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeText, jobDescription: jd, matchedSkills: matched, missingSkills: missing, scores }),
      });

      const data = await apiRes.json();
      if (!apiRes.ok || !data.success) throw new Error(data.error || "AI API call failed");

      setResult({ resumeText, jdText:jd, resumeSkills, jdSkills, matched, missing, scores, grade, gradeLabel, gradeColor, ai: data.insights });
      setActiveTab("overview");
      setStep("result");
    } catch (err) {
      console.error(err);
      setError(err.message || "Something went wrong. Please try again.");
      setStep("upload");
    }
  };

  const reset = () => { setStep("upload"); setFile(null); setJD(""); setResult(null); setError(""); };

  // ── Styles ─────────────────────────────────────────────────────────────────
  const card = {
    background:"rgba(255,255,255,0.03)",
    border:"1px solid rgba(255,255,255,0.07)",
    borderRadius:16, padding:28
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div style={{ minHeight:"100vh", background:"linear-gradient(135deg,#07070f 0%,#0f0a1e 45%,#080f1e 100%)",
      fontFamily:"'Segoe UI',system-ui,sans-serif", color:"white", position:"relative", overflowX:"hidden" }}>

      {/* Grid bg */}
      <div style={{ position:"fixed", inset:0, pointerEvents:"none",
        backgroundImage:"linear-gradient(rgba(139,92,246,0.035) 1px,transparent 1px),linear-gradient(90deg,rgba(139,92,246,0.035) 1px,transparent 1px)",
        backgroundSize:"44px 44px" }}/>
      {/* Orbs */}
      <div style={{ position:"fixed", width:600, height:600, borderRadius:"50%",
        background:"radial-gradient(circle,rgba(139,92,246,0.1) 0%,transparent 70%)", top:-150, left:-150, pointerEvents:"none" }}/>
      <div style={{ position:"fixed", width:450, height:450, borderRadius:"50%",
        background:"radial-gradient(circle,rgba(59,130,246,0.07) 0%,transparent 70%)", bottom:-80, right:-80, pointerEvents:"none" }}/>

      {/* ── Header ── */}
      <header style={{ padding:"20px 36px", display:"flex", alignItems:"center", justifyContent:"space-between",
        borderBottom:"1px solid rgba(255,255,255,0.05)", position:"relative", zIndex:10 }}>
        <div style={{ display:"flex", alignItems:"center", gap:12 }}>
          <div style={{ width:36, height:36, borderRadius:10,
            background:"linear-gradient(135deg,#7c3aed,#2563eb)",
            display:"flex", alignItems:"center", justifyContent:"center",
            fontSize:20, fontWeight:900 }}>N</div>
          <span style={{ fontSize:22, fontWeight:900, letterSpacing:"-0.03em",
            background:"linear-gradient(90deg,#c4b5fd,#93c5fd)", WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent" }}>
            NexusCV
          </span>
          <span style={{ fontSize:11, background:"rgba(139,92,246,0.18)",
            border:"1px solid rgba(139,92,246,0.35)", borderRadius:6,
            padding:"2px 8px", color:"#c4b5fd", letterSpacing:"0.08em", fontWeight:700 }}>
            GEMINI AI
          </span>
        </div>
        {step==="result" && (
          <button onClick={reset} style={{ background:"rgba(255,255,255,0.06)", border:"1px solid rgba(255,255,255,0.1)",
            color:"rgba(255,255,255,0.65)", padding:"8px 18px", borderRadius:8, cursor:"pointer", fontSize:13, fontWeight:600 }}>
            ← New Analysis
          </button>
        )}
      </header>

      <div style={{ maxWidth:1100, margin:"0 auto", padding:"0 24px 80px", position:"relative", zIndex:5 }}>

        {/* ════════ UPLOAD STEP ════════ */}
        {step==="upload" && (
          <div style={{ paddingTop:56 }}>
            {/* Hero */}
            <div style={{ textAlign:"center", marginBottom:52 }}>
              <div style={{ display:"inline-flex", alignItems:"center", gap:8,
                background:"rgba(139,92,246,0.1)", border:"1px solid rgba(139,92,246,0.22)",
                borderRadius:20, padding:"6px 16px", marginBottom:22, fontSize:13, color:"#c4b5fd" }}>
                <span style={{ width:6, height:6, borderRadius:"50%", background:"#10b981", display:"inline-block", boxShadow:"0 0 8px #10b981" }}/>
                Powered by Gemini AI • Real Recommendations, Not Templates
              </div>
              <h1 style={{ fontSize:"clamp(38px,6vw,68px)", fontWeight:900, lineHeight:1.06,
                letterSpacing:"-0.04em", margin:"0 0 18px",
                background:"linear-gradient(135deg,#ffffff 25%,#c4b5fd 60%,#93c5fd 100%)",
                WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent" }}>
                Your Resume.<br/>Decoded by AI.
              </h1>
              <p style={{ fontSize:17, color:"rgba(255,255,255,0.48)", maxWidth:520, margin:"0 auto", lineHeight:1.75 }}>
                Upload your resume, paste a job description, and get deep AI-powered analysis — including ATS scoring, skill gaps, and personalised recommendations.
              </p>
            </div>

            {/* Error banner */}
            {error && (
              <div style={{ background:"rgba(239,68,68,0.1)", border:"1px solid rgba(239,68,68,0.3)", borderRadius:12,
                padding:"14px 20px", marginBottom:24, fontSize:14, color:"#fca5a5", display:"flex", gap:10, alignItems:"center" }}>
                ⚠ {error}
              </div>
            )}

            {/* Inputs */}
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:24 }}>
              {/* Drop zone */}
              <div onDrop={onDrop}
                onDragOver={e=>{e.preventDefault();setDragOver(true);}}
                onDragLeave={()=>setDragOver(false)}
                onClick={()=>fileRef.current.click()}
                style={{ border:`2px dashed ${dragOver?"#8b5cf6":file?"#10b981":"rgba(255,255,255,0.1)"}`,
                  borderRadius:16, padding:40, textAlign:"center", cursor:"pointer",
                  background: dragOver?"rgba(139,92,246,0.06)":file?"rgba(16,185,129,0.04)":"rgba(255,255,255,0.02)",
                  transition:"all 0.25s", minHeight:260,
                  display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:16 }}>
                <input ref={fileRef} type="file" accept=".pdf,.doc,.docx,.txt" style={{ display:"none" }}
                  onChange={e=>setFile(e.target.files[0])}/>
                <div style={{ fontSize:52, lineHeight:1 }}>{file?"✅":"📄"}</div>
                {file ? (
                  <>
                    <p style={{ fontWeight:700, fontSize:15, color:"#10b981", margin:0, wordBreak:"break-all" }}>{file.name}</p>
                    <p style={{ color:"rgba(255,255,255,0.38)", fontSize:13, margin:0 }}>Click to change file</p>
                  </>
                ) : (
                  <>
                    <p style={{ fontWeight:700, fontSize:17, margin:0, color:"rgba(255,255,255,0.85)" }}>Drop your resume here</p>
                    <p style={{ color:"rgba(255,255,255,0.38)", fontSize:13, margin:0 }}>
                      PDF, DOCX, TXT<br/>
                      <span style={{ fontSize:12, color:"rgba(255,255,255,0.28)" }}>Tip: .txt files parse most reliably</span>
                    </p>
                    <div style={{ background:"rgba(139,92,246,0.14)", border:"1px solid rgba(139,92,246,0.28)",
                      borderRadius:8, padding:"8px 20px", color:"#c4b5fd", fontSize:13, fontWeight:700 }}>
                      Browse Files
                    </div>
                  </>
                )}
              </div>

              {/* JD */}
              <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
                <label style={{ fontSize:13, fontWeight:700, color:"rgba(255,255,255,0.6)",
                  letterSpacing:"0.06em", textTransform:"uppercase" }}>
                  Job Description
                </label>
                <textarea value={jd} onChange={e=>setJD(e.target.value)}
                  placeholder={"Paste the full job description here...\n\nInclude role requirements, responsibilities, and required skills for the most accurate AI analysis."}
                  style={{ flex:1, background:"rgba(255,255,255,0.03)", border:"1px solid rgba(255,255,255,0.09)",
                    borderRadius:12, padding:18, color:"white", fontSize:14, lineHeight:1.75,
                    resize:"none", outline:"none", fontFamily:"inherit", minHeight:250,
                    transition:"border-color 0.2s" }}
                  onFocus={e=>e.target.style.borderColor="rgba(139,92,246,0.45)"}
                  onBlur={e=>e.target.style.borderColor="rgba(255,255,255,0.09)"}/>
                <div style={{ display:"flex", justifyContent:"space-between", fontSize:12, color:"rgba(255,255,255,0.28)" }}>
                  <span>More detail → better AI analysis</span>
                  <span>{jd.length} chars</span>
                </div>
              </div>
            </div>

            {/* CTA */}
            <div style={{ textAlign:"center", marginTop:40 }}>
              <button onClick={analyze} disabled={!file||!jd.trim()}
                style={{ background:file&&jd.trim()?"linear-gradient(135deg,#7c3aed,#2563eb)":"rgba(255,255,255,0.05)",
                  border:"none", color:file&&jd.trim()?"white":"rgba(255,255,255,0.28)",
                  padding:"16px 52px", borderRadius:12, fontSize:16, fontWeight:800,
                  cursor:file&&jd.trim()?"pointer":"not-allowed", letterSpacing:"0.02em",
                  transition:"all 0.25s", boxShadow:file&&jd.trim()?"0 0 40px rgba(124,58,237,0.28)":"none" }}>
                Analyze My Resume →
              </button>
              <p style={{ marginTop:14, fontSize:13, color:"rgba(255,255,255,0.28)" }}>
                Gemini AI analysis takes 10–20 seconds
              </p>
            </div>
          </div>
        )}

        {/* ════════ LOADING STEP ════════ */}
        {step==="loading" && (
          <div style={{ textAlign:"center", paddingTop:110 }}>
            <div style={{ position:"relative", display:"inline-block", marginBottom:36 }}>
              <div style={{ width:80, height:80, borderRadius:"50%", border:"3px solid transparent",
                borderTopColor:"#8b5cf6", borderRightColor:"#3b82f6",
                animation:"spin 1s linear infinite" }}/>
              <div style={{ position:"absolute", inset:8, borderRadius:"50%", border:"2px solid transparent",
                borderTopColor:"rgba(139,92,246,0.3)", animation:"spin 1.6s linear infinite reverse" }}/>
            </div>
            <h2 style={{ fontSize:26, fontWeight:800, marginBottom:14,
              background:"linear-gradient(90deg,#c4b5fd,#93c5fd)", WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent" }}>
              Analyzing Your Resume
            </h2>
            <p style={{ fontSize:15, color:"rgba(255,255,255,0.45)" }}>{loadMsg}</p>
            <div style={{ display:"flex", justifyContent:"center", gap:8, marginTop:28, flexWrap:"wrap" }}>
              {["Reading File","Extracting Skills","Scoring ATS","Gemini AI"].map(s=>(
                <span key={s} style={{ background:"rgba(139,92,246,0.1)", border:"1px solid rgba(139,92,246,0.2)",
                  borderRadius:20, padding:"5px 14px", fontSize:12, color:"#c4b5fd" }}>{s}</span>
              ))}
            </div>
            <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
          </div>
        )}

        {/* ════════ RESULT STEP ════════ */}
        {step==="result" && result && (
          <div style={{ paddingTop:36 }}>

            {/* Banner */}
            <div style={{ background:"linear-gradient(135deg,rgba(139,92,246,0.11),rgba(59,130,246,0.07))",
              border:"1px solid rgba(139,92,246,0.18)", borderRadius:20, padding:"28px 36px",
              display:"flex", alignItems:"center", justifyContent:"space-between",
              marginBottom:28, flexWrap:"wrap", gap:24 }}>
              <div>
                <div style={{ display:"flex", alignItems:"center", gap:14, marginBottom:10 }}>
                  <span style={{ fontSize:52, fontWeight:900, color:result.gradeColor, fontFamily:"monospace" }}>{result.grade}</span>
                  <div>
                    <div style={{ fontSize:22, fontWeight:800, color:"white" }}>{result.gradeLabel}</div>
                    <div style={{ fontSize:14, color:"rgba(255,255,255,0.45)" }}>Overall Resume Assessment</div>
                  </div>
                </div>
                {result.ai?.summary && (
                  <p style={{ fontSize:15, color:"rgba(255,255,255,0.62)", maxWidth:500, lineHeight:1.75, margin:0 }}>
                    {result.ai.summary}
                  </p>
                )}
              </div>
              <div style={{ display:"flex", gap:28, flexWrap:"wrap" }}>
                <RadialGauge value={result.scores.accuracy}   label="Accuracy"   color="#8b5cf6"/>
                <RadialGauge value={result.scores.confidence} label="Confidence" color="#3b82f6"/>
                <RadialGauge value={result.scores.ats}        label="ATS Score"  color="#10b981"/>
              </div>
            </div>

            {/* Tabs */}
            <div style={{ display:"flex", gap:3, marginBottom:24,
              background:"rgba(255,255,255,0.025)", borderRadius:12, padding:4,
              border:"1px solid rgba(255,255,255,0.055)" }}>
              {[
                { id:"overview",  label:"Overview"          },
                { id:"skills",    label:"Skills Analysis"   },
                { id:"ai",        label:"AI Recommendations"},
                { id:"ats",       label:"ATS Optimization"  },
              ].map(t=>(
                <button key={t.id} onClick={()=>setActiveTab(t.id)} style={{
                  flex:1, padding:"10px 12px", borderRadius:8, border:"none", cursor:"pointer",
                  fontSize:14, fontWeight:700, transition:"all 0.2s",
                  background: activeTab===t.id ? "rgba(139,92,246,0.22)" : "transparent",
                  color:       activeTab===t.id ? "#c4b5fd" : "rgba(255,255,255,0.38)"
                }}>{t.label}</button>
              ))}
            </div>

            {/* ── Tab: Overview ── */}
            {activeTab==="overview" && (
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:24 }}>
                <div style={card}>
                  <h3 style={{ margin:"0 0 22px", fontSize:13, fontWeight:700, color:"rgba(255,255,255,0.6)",
                    letterSpacing:"0.08em", textTransform:"uppercase" }}>Score Breakdown</h3>
                  <ScoreBar label="Skills Match"      value={result.scores.skills}     color="#8b5cf6"/>
                  <ScoreBar label="ATS Compatibility" value={result.scores.ats}         color="#10b981"/>
                  <ScoreBar label="AI Confidence"     value={result.scores.confidence}  color="#3b82f6"/>
                  <ScoreBar label="Projects Signal"   value={result.scores.projects}    color="#f59e0b"/>
                  <ScoreBar label="Experience Signal" value={result.scores.experience}  color="#ec4899"/>
                </div>

                <div style={{ ...card, display:"flex", flexDirection:"column", alignItems:"center" }}>
                  <h3 style={{ margin:"0 0 12px", fontSize:13, fontWeight:700, color:"rgba(255,255,255,0.6)",
                    letterSpacing:"0.08em", textTransform:"uppercase", alignSelf:"flex-start" }}>Competency Radar</h3>
                  <RadarChart scores={result.scores}/>
                </div>

                {result.ai?.strengths?.length > 0 && (
                  <div style={{ ...card, background:"rgba(16,185,129,0.04)", border:"1px solid rgba(16,185,129,0.13)" }}>
                    <h3 style={{ margin:"0 0 16px", fontSize:13, fontWeight:700, color:"#10b981", letterSpacing:"0.08em", textTransform:"uppercase" }}>
                      Your Strengths
                    </h3>
                    {result.ai.strengths.map((s,i)=>(
                      <div key={i} style={{ display:"flex", gap:12, marginBottom:12, alignItems:"flex-start" }}>
                        <span style={{ color:"#10b981", fontSize:15, flexShrink:0, marginTop:2 }}>✓</span>
                        <p style={{ margin:0, fontSize:14, color:"rgba(255,255,255,0.72)", lineHeight:1.65 }}>{s}</p>
                      </div>
                    ))}
                  </div>
                )}

                {result.ai?.projectIdea && (
                  <div style={{ ...card, background:"rgba(245,158,11,0.04)", border:"1px solid rgba(245,158,11,0.18)" }}>
                    <h3 style={{ margin:"0 0 12px", fontSize:13, fontWeight:700, color:"#f59e0b", letterSpacing:"0.08em", textTransform:"uppercase" }}>
                      Standout Project Idea
                    </h3>
                    <p style={{ margin:0, fontSize:15, color:"rgba(255,255,255,0.72)", lineHeight:1.75 }}>
                      {result.ai.projectIdea}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* ── Tab: Skills ── */}
            {activeTab==="skills" && (
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:24 }}>
                <div style={{ ...card, border:"1px solid rgba(16,185,129,0.12)", background:"rgba(16,185,129,0.03)" }}>
                  <h3 style={{ margin:"0 0 16px", fontSize:13, fontWeight:700, color:"#10b981", letterSpacing:"0.08em", textTransform:"uppercase" }}>
                    Matched Skills ({result.matched.length})
                  </h3>
                  <div>
                    {result.matched.length > 0
                      ? result.matched.map(s=><SkillPill key={s} skill={s} matched={true}/>)
                      : <p style={{ color:"rgba(255,255,255,0.35)", fontSize:14 }}>No direct skill matches found.</p>}
                  </div>
                </div>

                <div style={{ ...card, border:"1px solid rgba(239,68,68,0.12)", background:"rgba(239,68,68,0.03)" }}>
                  <h3 style={{ margin:"0 0 16px", fontSize:13, fontWeight:700, color:"#ef4444", letterSpacing:"0.08em", textTransform:"uppercase" }}>
                    Missing Skills ({result.missing.length})
                  </h3>
                  <div>
                    {result.missing.length > 0
                      ? result.missing.map(s=><SkillPill key={s} skill={s} matched={false}/>)
                      : <p style={{ color:"rgba(255,255,255,0.35)", fontSize:14 }}>No skill gaps detected — great match!</p>}
                  </div>
                </div>

                {result.ai?.missingSkillsAdvice?.length > 0 && (
                  <div style={{ ...card, gridColumn:"1 / -1" }}>
                    <h3 style={{ margin:"0 0 20px", fontSize:13, fontWeight:700, color:"rgba(255,255,255,0.7)", letterSpacing:"0.08em", textTransform:"uppercase" }}>
                      How to Close the Skill Gap
                    </h3>
                    <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(280px,1fr))", gap:14 }}>
                      {result.ai.missingSkillsAdvice.map((tip,i)=>(
                        <div key={i} style={{ background:"rgba(139,92,246,0.07)", borderLeft:"3px solid #8b5cf6",
                          borderRadius:"0 10px 10px 0", padding:"14px 18px" }}>
                          <p style={{ margin:0, fontSize:14, color:"rgba(255,255,255,0.72)", lineHeight:1.65 }}>{tip}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ── Tab: AI Recommendations ── */}
            {activeTab==="ai" && (
              <div style={{ display:"grid", gap:16 }}>
                {result.ai?.recommendations?.length > 0 ? result.ai.recommendations.map((rec,i)=>{
                  const colors=["#8b5cf6","#3b82f6","#10b981","#f59e0b","#ec4899"];
                  const c = colors[i%colors.length];
                  return (
                    <div key={i} style={{ ...card, display:"flex", gap:20, alignItems:"flex-start",
                      cursor:"default", transition:"border-color 0.2s" }}
                      onMouseEnter={e=>e.currentTarget.style.borderColor=`${c}40`}
                      onMouseLeave={e=>e.currentTarget.style.borderColor="rgba(255,255,255,0.07)"}>
                      <div style={{ width:40, height:40, borderRadius:10, flexShrink:0,
                        background:`${c}18`, border:`1px solid ${c}35`,
                        display:"flex", alignItems:"center", justifyContent:"center",
                        fontWeight:800, fontSize:15, color:c, fontFamily:"monospace" }}>
                        {String(i+1).padStart(2,"0")}
                      </div>
                      <div>
                        <h4 style={{ margin:"0 0 8px", fontSize:15, fontWeight:800, color:"white" }}>{rec.title}</h4>
                        <p style={{ margin:0, fontSize:14, color:"rgba(255,255,255,0.58)", lineHeight:1.72 }}>{rec.detail}</p>
                      </div>
                    </div>
                  );
                }) : (
                  <div style={{ ...card, textAlign:"center", color:"rgba(255,255,255,0.38)", fontSize:15 }}>
                    No AI recommendations available — check console for errors.
                  </div>
                )}
              </div>
            )}

            {/* ── Tab: ATS ── */}
            {activeTab==="ats" && (
              <div>
                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:24, marginBottom:24 }}>
                  <div style={{ ...card, textAlign:"center" }}>
                    <div style={{ fontSize:60, fontWeight:900, fontFamily:"monospace",
                      color: result.scores.ats>=70?"#10b981":result.scores.ats>=50?"#f59e0b":"#ef4444" }}>
                      {result.scores.ats}%
                    </div>
                    <div style={{ fontSize:14, color:"rgba(255,255,255,0.45)", marginTop:8 }}>ATS Compatibility Score</div>
                    <div style={{ marginTop:14, fontSize:13, display:"inline-block", borderRadius:20, padding:"7px 18px",
                      background: result.scores.ats>=70?"rgba(16,185,129,0.1)":"rgba(245,158,11,0.1)",
                      color:      result.scores.ats>=70?"#10b981":"#f59e0b",
                      border:     `1px solid ${result.scores.ats>=70?"rgba(16,185,129,0.25)":"rgba(245,158,11,0.25)"}` }}>
                      {result.scores.ats>=70?"Good ATS Compatibility":result.scores.ats>=50?"Needs Optimization":"Poor ATS Compatibility"}
                    </div>
                  </div>

                  <div style={card}>
                    <h3 style={{ margin:"0 0 20px", fontSize:13, fontWeight:700, color:"rgba(255,255,255,0.6)",
                      letterSpacing:"0.08em", textTransform:"uppercase" }}>ATS Signal Breakdown</h3>
                    <ScoreBar label="Keyword Matching"  value={result.scores.skills}     color="#8b5cf6"/>
                    <ScoreBar label="Project Keywords"  value={result.scores.projects}    color="#10b981"/>
                    <ScoreBar label="Experience Terms"  value={result.scores.experience}  color="#3b82f6"/>
                  </div>
                </div>

                {result.ai?.atsOptimizations?.length > 0 && (
                  <div style={card}>
                    <h3 style={{ margin:"0 0 20px", fontSize:13, fontWeight:700, color:"rgba(255,255,255,0.7)",
                      letterSpacing:"0.08em", textTransform:"uppercase" }}>Gemini AI — ATS Optimization Tips</h3>
                    <div style={{ display:"grid", gap:12 }}>
                      {result.ai.atsOptimizations.map((tip,i)=>(
                        <div key={i} style={{ display:"flex", gap:14, alignItems:"flex-start",
                          padding:"14px 18px", background:"rgba(59,130,246,0.05)",
                          borderRadius:10, border:"1px solid rgba(59,130,246,0.1)" }}>
                          <span style={{ color:"#3b82f6", fontWeight:800, fontFamily:"monospace", fontSize:14, flexShrink:0 }}>
                            {String(i+1).padStart(2,"0")}
                          </span>
                          <p style={{ margin:0, fontSize:14, color:"rgba(255,255,255,0.68)", lineHeight:1.7 }}>{tip}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

          </div>
        )}
      </div>
    </div>
  );
}
