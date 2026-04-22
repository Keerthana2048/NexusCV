export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  try {
    const { resumeText, jobDescription, matchedSkills, missingSkills, scores } = req.body;

    if (!resumeText || !jobDescription) {
      return res.status(400).json({ error: "Missing resumeText or jobDescription" });
    }

    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ error: "GROQ_API_KEY not set on Vercel. Add it in Settings → Environment Variables." });
    }

    const prompt = `You are an expert resume coach and senior technical recruiter. Analyze this resume against the job description and give specific, honest, actionable feedback.

RESUME TEXT:
${(resumeText || "").slice(0, 3000)}

JOB DESCRIPTION:
${(jobDescription || "").slice(0, 1500)}

MATCHED SKILLS: ${(matchedSkills || []).join(", ") || "None detected"}
MISSING SKILLS: ${(missingSkills || []).join(", ") || "None"}
ATS SCORE: ${scores?.ats || 0}%
ACCURACY SCORE: ${scores?.accuracy || 0}%

Reply ONLY with a valid JSON object. No markdown, no backticks, no extra text. Start with { and end with }.

{
  "summary": "2-3 sentence honest assessment of this resume for this specific role",
  "strengths": [
    "specific strength 1 based on actual resume content",
    "specific strength 2",
    "specific strength 3"
  ],
  "recommendations": [
    { "title": "Short action title", "detail": "Very specific actionable advice for this role and resume" },
    { "title": "Short action title", "detail": "Very specific actionable advice" },
    { "title": "Short action title", "detail": "Very specific actionable advice" },
    { "title": "Short action title", "detail": "Very specific actionable advice" },
    { "title": "Short action title", "detail": "Very specific actionable advice" }
  ],
  "missingSkillsAdvice": [
    "How to quickly learn or demonstrate missing skill 1",
    "How to quickly learn or demonstrate missing skill 2",
    "How to quickly learn or demonstrate missing skill 3"
  ],
  "atsOptimizations": [
    "Specific ATS tip referencing actual keywords from the job description",
    "Specific ATS formatting tip",
    "Specific ATS keyword tip"
  ],
  "projectIdea": "One specific end-to-end project that would make this candidate stand out for this exact role, with tech stack"
}`;

    const groqRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        messages: [
          { role: "system", content: "You are an expert resume coach. Always respond with valid JSON only. No markdown, no backticks." },
          { role: "user", content: prompt }
        ],
        temperature: 0.7,
        max_tokens: 1500,
      }),
    });

    if (!groqRes.ok) {
      const errText = await groqRes.text();
      console.error("Groq API error:", errText);
      return res.status(502).json({ error: `AI API error ${groqRes.status}: ${errText.slice(0, 200)}` });
    }

    const groqData = await groqRes.json();
    const rawText = groqData?.choices?.[0]?.message?.content || "";

    if (!rawText) {
      return res.status(502).json({ error: "AI returned an empty response. Please try again." });
    }

    const clean = rawText.replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/\s*```$/i, "").trim();
    const jsonMatch = clean.match(/\{[\s\S]*\}/);

    if (!jsonMatch) {
      console.error("No JSON found in response:", rawText.slice(0, 300));
      return res.status(502).json({ error: "AI response was not valid JSON. Please try again." });
    }

    const insights = JSON.parse(jsonMatch[0]);
    return res.status(200).json({ success: true, insights });

  } catch (err) {
    console.error("Handler error:", err.message);
    return res.status(500).json({ error: `Server error: ${err.message}` });
  }
}
