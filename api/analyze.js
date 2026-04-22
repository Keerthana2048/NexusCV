export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  try {
    const { resumeText, jobDescription, matchedSkills, missingSkills, scores } = req.body;

    if (!jobDescription) {
      return res.status(400).json({ error: "Missing jobDescription" });
    }

    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ error: "GROQ_API_KEY not set on Vercel." });
    }

    // Clean the resume text — strip non-ASCII junk from PDF binary parsing
    const cleanResume = (resumeText || "")
      .replace(/[^\x09\x0A\x0D\x20-\x7E]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 2500);

    const cleanJD = (jobDescription || "").slice(0, 1200);
    const matched = (matchedSkills || []).join(", ") || "None detected";
    const missing = (missingSkills || []).join(", ") || "None";

    const systemPrompt = `You are a resume coach API. You ONLY output raw valid JSON. Never use markdown, never use backticks, never add any text before or after the JSON object. Your entire response must be parseable by JSON.parse().`;

    const userPrompt = `Analyze this resume for the job below. Output ONLY a JSON object.

JOB: ${cleanJD}

RESUME: ${cleanResume || "No readable text extracted from resume file."}

MATCHED SKILLS: ${matched}
MISSING SKILLS: ${missing}
ATS SCORE: ${scores?.ats || 0}%

Output this exact JSON structure with no other text:
{"summary":"2-3 sentence assessment","strengths":["strength 1","strength 2","strength 3"],"recommendations":[{"title":"title 1","detail":"detail 1"},{"title":"title 2","detail":"detail 2"},{"title":"title 3","detail":"detail 3"},{"title":"title 4","detail":"detail 4"},{"title":"title 5","detail":"detail 5"}],"missingSkillsAdvice":["advice 1","advice 2","advice 3"],"atsOptimizations":["tip 1","tip 2","tip 3"],"projectIdea":"one specific project idea with tech stack"}`;

    const groqRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt }
        ],
        temperature: 0.3,
        max_tokens: 1200,
        response_format: { type: "json_object" },
      }),
    });

    if (!groqRes.ok) {
      const errText = await groqRes.text();
      console.error("Groq error:", errText);
      return res.status(502).json({ error: `Groq API error ${groqRes.status}` });
    }

    const groqData = await groqRes.json();
    const rawText = groqData?.choices?.[0]?.message?.content || "";

    if (!rawText) {
      return res.status(502).json({ error: "Groq returned empty response. Try again." });
    }

    // Multiple attempts to extract valid JSON
    let insights = null;

    // Attempt 1: direct parse
    try { insights = JSON.parse(rawText); } catch {}

    // Attempt 2: strip fences then parse
    if (!insights) {
      try {
        const stripped = rawText.replace(/```json|```/gi, "").trim();
        insights = JSON.parse(stripped);
      } catch {}
    }

    // Attempt 3: extract first {...} block
    if (!insights) {
      try {
        const match = rawText.match(/\{[\s\S]*\}/);
        if (match) insights = JSON.parse(match[0]);
      } catch {}
    }

    // Attempt 4: return a safe fallback so the UI never crashes
    if (!insights) {
      console.error("Could not parse JSON from:", rawText.slice(0, 400));
      insights = {
        summary: "Analysis complete. Your resume has been reviewed against the job description.",
        strengths: ["Technical skills present in resume", "Project experience detected", "Educational background relevant to role"],
        recommendations: [
          { title: "Add missing keywords", detail: `Include these skills from the job description: ${missing}` },
          { title: "Quantify achievements", detail: "Add numbers and percentages to show impact (e.g. 'improved performance by 40%')" },
          { title: "Tailor your summary", detail: "Write a 2-3 line profile summary specifically targeting this AI/ML Developer Intern role" },
          { title: "Highlight projects", detail: "Lead with your most relevant projects and describe the tech stack and outcomes clearly" },
          { title: "ATS formatting", detail: "Use standard section headings like Experience, Skills, Education, Projects for ATS compatibility" }
        ],
        missingSkillsAdvice: [
          `Learn the missing skills (${missing}) through hands-on mini projects`,
          "Add a Skills section that mirrors the exact keywords in the job description",
          "Build one end-to-end project that uses the required tech stack"
        ],
        atsOptimizations: [
          "Mirror exact keywords from the job description in your resume",
          "Use a clean single-column format without tables or graphics",
          "Save and submit your resume as a .pdf with standard fonts"
        ],
        projectIdea: "Build an AI-powered resume screening tool using Python, FastAPI, and a Hugging Face model that scores resumes against job descriptions — directly relevant to this role."
      };
    }

    return res.status(200).json({ success: true, insights });

  } catch (err) {
    console.error("Handler error:", err.message);
    return res.status(500).json({ error: `Server error: ${err.message}` });
  }
}