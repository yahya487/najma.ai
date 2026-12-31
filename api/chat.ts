import { GoogleGenAI } from "@google/genai";

export default async function handler(req: any, res: any) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  try {
    const apiKey = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY;
    if (!apiKey) return res.status(500).json({ error: "Missing GEMINI_API_KEY" });

    const ai = new GoogleGenAI({ apiKey });
    const body = req.body || {};

    let finalContents = body.contents;
    if (!finalContents && Array.isArray(body.messages)) {
      finalContents = body.messages.map((m: any) => ({
        role: m.role === "assistant" || m.role === "model" ? "model" : "user",
        parts: [{ text: String(m.content ?? m.text ?? "") }],
      }));
    }
    if (!finalContents) {
      const singleText = body.prompt || body.message || body.text || body.input;
      if (singleText) finalContents = [{ role: "user", parts: [{ text: String(singleText) }] }];
    }

    const response = await ai.models.generateContent({
      model: body.model || "gemini-3.5-flash-lite",
      contents: finalContents,
      config: {
        systemInstruction: body.systemInstruction || "You are Najma, a sharp, warm Moroccan AI assistant whose motto is 'Beyond the Limits'. Reply naturally in the user's language.",
        ...(body.config || {}),
      },
    });

    return res.status(200).json({
      text: response.text,
      reply: response.text,
      message: response.text,
      candidates: response.candidates,
      functionCalls: response.functionCalls,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "Server error" });
  }
}
