import { GoogleGenAI } from "@google/genai";

export default async function handler(req: any, res: any) {
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Method not allowed" });
  try {
    const apiKey = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY;
    if (!apiKey) return res.status(500).json({ ok: false, error: "Missing GEMINI_API_KEY" });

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

    const answer = response.text || "";

    // If the frontend expects Server-Sent Events (streaming), stream the text chunks cleanly
    if (req.headers.accept?.includes("text/event-stream") || body.stream) {
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.write(`data: ${JSON.stringify({ type: "text", text: answer, delta: answer, content: answer })}\n\n`);
      res.write(`data: ${JSON.stringify({ type: "done", text: answer })}\n\n`);
      return res.end();
    }

    return res.status(200).json({
      ok: true,
      text: answer,
      reply: answer,
      content: answer,
      message: answer,
      data: { text: answer, reply: answer },
      candidates: response.candidates,
      functionCalls: response.functionCalls,
    });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err?.message || "Server error" });
  }
}
