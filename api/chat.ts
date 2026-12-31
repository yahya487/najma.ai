import { GoogleGenAI } from "@google/genai";

export default async function handler(req: any, res: any) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  try {
    const apiKey = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY;
    if (!apiKey) return res.status(500).json({ error: "Missing GEMINI_API_KEY" });

    const ai = new GoogleGenAI({ apiKey });
    const { contents, config, model, message, history } = req.body;

    const finalContents = contents || [
      ...(Array.isArray(history) ? history : []),
      ...(message ? [{ role: "user", parts: [{ text: message }] }] : []),
    ];

    const response = await ai.models.generateContent({
      model: model || "gemini-3.5-flash-lite",
      contents: finalContents,
      config,
    });

    return res.status(200).json({
      text: response.text,
      reply: response.text,
      candidates: response.candidates,
      functionCalls: response.functionCalls,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "Server error" });
  }
}
