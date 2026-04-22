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

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ error: "GEMINI_API_KEY environment variable is not set on Vercel. Go to Vercel Dashboard → Settings → Environment Variables and add it, then redeploy." });
    }

    const prompt = `You are an expert resume coach and senior technical recruiter at a top tech company. Analyze this resume against the job description and provide deeply specific, honest, and actionable feedback.

RESUME TEXT:
${(resumeText || "").slice(0, 3000)}

JOB DESCRIPTION:
${(jobDescription || "").slice(0, 1500)}

MATCHED SKILLS: ${(matchedSkills || []).join(", ") || "None detected"}
MISSING SKILLS: ${(missingSkills || []).join(", ") || "None"}
ATS SCORE: ${scores?.ats || 0}%
ACCURACY SCORE: ${scores?.accuracy || 0}%

Respond ONLY with a valid JSON object. No markdown, no code fences, no backticks, no explanation text before or after the JSON. Start your response with { and end with }.

{
  "summary": "2-3 sentence honest assessment of this resume for this specific role",
  "strengths": [
    "specific strength 1 referencing actual resume content",
    "specific strength 2",
    "specific strength 3"
  ],
  "recommendations": [
    { "title": "Short action title", "detail": "Very specific actionable advice referencing the actual job and resume content" },
    { "title": "Short action title", "detail": "Very specific actionable advice" },
    { "title": "Short action title", "detail": "Very specific actionable advice" },
    { "title": "Short action title", "detail": "Very specific actionable advice" },
    { "title": "Short action title", "detail": "Very specific actionable advice" }
  ],
  "missingSkillsAdvice": [
    "Specific advice on how to quickly learn or demonstrate the first missing skill",
    "Specific advice for the second missing skill",
    "Specific advice for the third missing skill"
  ],
  "atsOptimizations": [
    "Specific ATS tip that references actual keywords from the job description",
    "Specific ATS formatting tip",
    "Specific ATS keyword tip"
  ],
  "projectIdea": "One specific end-to-end project idea that would make this candidate stand out for this exact role, including recommended tech stack"
}`;

    // Use fetch directly against Gemini REST API — no npm package needed
    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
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

    if (!geminiRes.ok) {
      const errText = await geminiRes.text();
      console.error("Gemini API error:", errText);
      return res.status(502).json({ error: `Gemini API error: ${geminiRes.status}. Check your API key is valid and has quota.` });
    }

    const geminiData = await geminiRes.json();
    const rawText = geminiData?.candidates?.[0]?.content?.parts?.[0]?.text || "";

    if (!rawText) {
      return res.status(502).json({ error: "Gemini returned an empty response. Try again." });
    }

    // Strip any accidental markdown fences
    const clean = rawText
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    // Extract JSON object even if there's surrounding text
    const jsonMatch = clean.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      console.error("Could not find JSON in Gemini response:", rawText.slice(0, 300));
      return res.status(502).json({ error: "Gemini response was not valid JSON. Try again." });
    }

    const insights = JSON.parse(jsonMatch[0]);
    return res.status(200).json({ success: true, insights });

  } catch (err) {
    console.error("Handler error:", err.message, err.stack);
    return res.status(500).json({ error: `Server error: ${err.message}` });
  }
}
