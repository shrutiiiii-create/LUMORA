
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return res.status(503).json({
      error: "AI is not configured. Add GEMINI_API_KEY in Vercel environment variables."
    });
  }

  try {
    const messages = Array.isArray(req.body?.messages)
      ? req.body.messages.slice(-12)
      : [];

    if (!messages.length) {
      return res.status(400).json({ error: "No message received." });
    }

    const contents = messages.map(message => ({
      role: message.role === "assistant" ? "model" : "user",
      parts: [{ text: String(message.content || "").slice(0, 3000) }]
    }));

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{
              text: `You are LUMORA, a warm, practical personal AI assistant.
Help with daily planning, study, tasks, organisation and general questions.
Use clear, encouraging language and simple explanations.
Do not ask for passwords, API keys or sensitive personal information.
Keep answers useful and reasonably concise.`
            }]
          },
          contents,
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 900
          }
        })
      }
    );

    const raw = await response.text();
    let result;

    try {
      result = JSON.parse(raw);
    } catch {
      throw new Error("AI provider returned an invalid response.");
    }

    if (!response.ok) {
      return res.status(502).json({
        error: result?.error?.message || "AI provider request failed."
      });
    }

    const reply = result?.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("\n")
      .trim();

    if (!reply) {
      throw new Error("AI returned an empty reply.");
    }

    return res.status(200).json({ reply });

  } catch (error) {
    console.error("LUMORA error:", error);
    return res.status(500).json({
      error: error.message || "Unexpected server error."
    });
  }
}
