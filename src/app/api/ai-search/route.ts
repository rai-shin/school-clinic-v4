import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

export async function POST(req: Request) {
  try {
    const { query } = await req.json();
    if (!query || !query.trim()) {
      return NextResponse.json({ error: "Query is required" }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "Missing GEMINI_API_KEY" }, { status: 500 });
    }

    const client = new GoogleGenerativeAI(apiKey);
    const model = client.getGenerativeModel({ model: "gemini-1.5" });

    // ✅ Pass the query as a simple string
    const result = await model.generateContent(query);

    // Access the text from the response
    const text = result.response.text();

    return NextResponse.json({ answer: text });
  } catch (err: any) {
    console.error("🔥 GEMINI ROUTE ERROR:", err);
    return NextResponse.json(
      { error: "AI search failed", details: err.message },
      { status: 500 }
    );
  }
}
