// Local development API server — runs on port 3001
// In production (Vercel), api/analyze.js handles this automatically
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const fetch = require("node-fetch");

const app = express();
app.use(cors());
app.use(express.json());

app.post("/api/analyze", async (req, res) => {
  const { resumeText, jd, resumeSkills, jdSkills, missing, atsScore, accuracyScore } = req.body;

  const API_KEY = process.env.GEMINI_API_KEY;
  if (!API_KEY || API_KEY === "your_gemini_api_key_here") {
    return res.status(500).json({ error: "GEMINI_API_KEY not set in .env file" });
  }

  const prompt = `You are an expert resume coach and senior technical recruiter with 15+ years of experience. Analyze this resume against the job description carefully.

RESUME TEXT:
${(resumeText || "").slice(0, 3000)}

JOB DESCRIPTION:
${(jd || "").slice(0, 2000)}

DETECTED SKILLS IN RESUME: ${(resumeSkills || []).join(", ") || "None detected"}
SKILLS REQUIRED BY JOB: ${(jdSkills || []).join(", ") || "Not specified"}
MISSING SKILLS: ${(missing || []).join(", ") || "None"}
ATS SCORE: ${Math.round(atsScore || 0)}%
OVERALL MATCH: ${Math.round(accuracyScore || 0)}%

Provide deeply specific, personalized analysis. Reference actual content from the resume. Do NOT be generic.

Respond ONLY with valid JSON, no markdown, no backticks, no explanation:
{
  "summary": "2-3 sentence honest assessment referencing the actual resume content and role",
  "strengths": ["specific strength 1", "specific strength 2", "specific strength 3"],
  "recommendations": [
    {"title": "Action title", "detail": "Very specific actionable advice referencing their actual resume"},
    {"title": "Action title", "detail": "Very specific actionable advice"},
    {"title": "Action title", "detail": "Very specific actionable advice"},
    {"title": "Action title", "detail": "Very specific actionable advice"},
    {"title": "Action title", "detail": "Very specific actionable advice"}
  ],
  "missingSkillsAdvice": [
    "Specific advice for acquiring missing skill 1 with resource suggestions",
    "Specific advice for missing skill 2",
    "Specific advice for missing skill 3"
  ],
  "atsOptimizations": [
    "Specific ATS tip referencing their resume format",
    "Specific keyword tip based on the job description",
    "Specific formatting or structure tip"
  ],
  "projectIdea": "One very specific project idea tailored to both their background AND this role"
}`;

  try {
    const geminiRes = await fetch(
  `https://generativelanguage.googleapis.com/v1/models/gemini-1.0-pro:generateContent?key=${API_KEY}`,
  {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 1500,
      },
    }),
  }
);

    const data = await geminiRes.json();

    if (data.error) {
      console.error("Gemini error:", data.error);
      return res.status(500).json({ error: data.error.message });
    }

    const rawText = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") || "{}";
    const clean = rawText.replace(/```json/g, "").replace(/```/g, "").trim();

    let parsed = {};
    try {
      parsed = JSON.parse(clean);
    } catch {
      const match = clean.match(/\{[\s\S]*\}/);
      if (match) { try { parsed = JSON.parse(match[0]); } catch {} }
    }

    console.log("✅ Gemini response received successfully");
    return res.status(200).json({ ai: parsed });
  } catch (err) {
    console.error("Server error:", err.message);
    return res.status(500).json({ error: err.message });
  }
});

app.listen(3001, () => {
  console.log("✅ API server running on http://localhost:3001");
  console.log("   Gemini key loaded:", process.env.GEMINI_API_KEY ? "YES ✓" : "NO ✗ — check your .env file");
});