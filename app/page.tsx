
"use client";

import { useState } from "react";

export default function Home() {
  const [prompt, setPrompt] = useState("");
  const [reply, setReply] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function askAI() {
    if (!prompt.trim()) return;

    setLoading(true);
    setReply("");
    setError("");

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ prompt }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Request failed");
      }

      setReply(data.reply);

    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="max-w-3xl mx-auto p-8">
      {/*
    <h1 className="text-3xl font-bold mb-2">
      My Local AI Assistant
    </h1>

      <p className="text-gray-500 mb-6">
        Powered by Ollama + Qwen 2.5 1.5B
      </p>
    */}

      <textarea
        className="w-full border rounded-lg p-4"
        rows={5}
        placeholder="Ask your AI anything..."
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
      />

      <button
        onClick={askAI}
        disabled={loading || !prompt.trim()}
        className="mt-4 bg-blue-600 text-white px-6 py-3 rounded-lg disabled:opacity-50"
      >
        {loading ? "AI is thinking..." : "Ask AI"}
      </button>

      {error && (
        <div className="mt-5 text-red-600">
          {error}
        </div>
      )}

      {reply && (
        <div className="mt-6 border rounded-lg p-5">
          <h2 className="font-bold mb-3">AI Response</h2>
          <p className="whitespace-pre-wrap">{reply}</p>
        </div>
      )}
    </main>
  );
}
