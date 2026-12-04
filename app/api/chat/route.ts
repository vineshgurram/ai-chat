
import { NextResponse } from "next/server";

export async function POST(request: Request) {
    try {
        const { prompt } = await request.json();

        if (!prompt || typeof prompt !== "string") {
            return NextResponse.json(
                { error: "Please enter a prompt" },
                { status: 400 }
            );
        }

        const ollamaResponse = await fetch(
            "http://localhost:11434/api/generate",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    model: "qwen2.5:1.5b",
                    prompt,
                    stream: false,
                }),
            }
        );

        if (!ollamaResponse.ok) {
            throw new Error("Ollama API connection failed");
        }

        const result = await ollamaResponse.json();

        return NextResponse.json({
            reply: result.response,
        });

    } catch (error) {
        console.error("Ollama error:", error);

        return NextResponse.json(
            { error: "Could not connect to Ollama. Check that Ollama is running." },
            { status: 500 }
        );
    }
}
