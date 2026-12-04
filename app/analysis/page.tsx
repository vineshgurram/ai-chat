"use client";

import Link from "next/link";
import { useRef, useState, type DragEvent } from "react";

// ============================================================================
// API Types — matches /api/reports/upload and /api/reports/analyze
// ============================================================================

interface UploadReportResponse {
  success: boolean;
  fileName: string;
  totalPages: number;
  extractedText: string;
  error?: string;
  details?: string;
}

interface ReportAnalysis {
  executive_summary: string;
  key_findings: string[];
  trends_and_patterns: string[];
  problems_and_risks: string[];
  recommendations: string[];
}

interface AnalyzeReportResponse {
  success: boolean;
  fileName: string;
  model: string;
  analysis: ReportAnalysis;
  error?: string;
  details?: string;
  reason?: string;
}

// ============================================================================
// API Integration Helpers — customize endpoints or headers here
// ============================================================================

async function uploadReportApi(file: File): Promise<UploadReportResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch("/api/reports/upload", {
    method: "POST",
    body: formData,
  });

  const data = (await response.json()) as UploadReportResponse;
  if (!response.ok) {
    throw new Error(data.details || data.error || "Failed to upload PDF");
  }
  return data;
}

async function analyzeReportApi(
  extractedText: string,
  fileName?: string
): Promise<AnalyzeReportResponse> {
  const response = await fetch("/api/reports/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ extractedText, fileName }),
  });

  const data = (await response.json()) as AnalyzeReportResponse;
  if (!response.ok) {
    const baseMsg = data.details || data.error || "Failed to analyze report";
    throw new Error(data.reason ? `${baseMsg} (${data.reason})` : baseMsg);
  }
  return data;
}

// ============================================================================
// Sample Data for UI Preview
// ============================================================================

const SAMPLE_TEXT = `Q3 2026 Business Performance Report
Total Revenue: $1,420,000 (+18.3% QoQ from $1,200,000 in Q2)
Operating Expenses: $910,000 (+12.1% QoQ)
Net Profit: $510,000 (+31.4% QoQ)
Customer Churn Rate: 4.8% (up from 3.6% in Q2)
Top Performing Region: North America ($780,000, 54.9% of total revenue)`;

const SAMPLE_ANALYSIS: AnalyzeReportResponse = {
  success: true,
  fileName: "Q3_2026_Business_Report.pdf",
  model: "qwen2.5:1.5b",
  analysis: {
    executive_summary:
      "Q3 2026 delivered strong top-line and bottom-line growth, with revenue rising 18.3% QoQ to $1,420,000 and net profit expanding 31.4% QoQ to $510,000, led by North America at 54.9% of total revenue.",
    key_findings: [
      "Total revenue grew from $1,200,000 in Q2 to $1,420,000 in Q3 (+18.3% QoQ).",
      "Net profit increased 31.4% QoQ to $510,000, outpacing operating expense growth of 12.1%.",
      "North America generated $780,000, accounting for 54.9% of total revenue.",
    ],
    trends_and_patterns: [
      "Operating leverage improved as revenue growth (18.3%) exceeded expense growth (12.1%).",
      "Customer churn ticked upward for the quarter, moving from 3.6% in Q2 to 4.8% in Q3.",
    ],
    problems_and_risks: [
      "Customer churn increased by 1.2 percentage points (from 3.6% to 4.8%), which could dampen recurring revenue if unaddressed.",
      "High geographic concentration with over half of revenue tied to North America.",
    ],
    recommendations: [
      "Launch a targeted customer retention and onboarding audit to bring churn back below 3.6%.",
      "Invest a portion of Q3 net profit gains into diversifying revenue outside North America.",
    ],
  },
};

// ============================================================================
// Page Component
// ============================================================================

export default function AnalysisDashboardPage() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [fileName, setFileName] = useState("");
  const [totalPages, setTotalPages] = useState<number | null>(null);
  const [extractedText, setExtractedText] = useState("");

  const [analysisResult, setAnalysisResult] =
    useState<AnalyzeReportResponse | null>(null);

  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState("");
  const [showRawJson, setShowRawJson] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);

  function handleFileSelect(file: File | undefined) {
    if (!file) return;
    setError("");

    if (file.type !== "application/pdf") {
      setError("Only PDF files are supported.");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError("PDF must be smaller than 10 MB.");
      return;
    }

    setSelectedFile(file);
    setFileName(file.name);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    handleFileSelect(e.dataTransfer.files?.[0]);
  }

  async function handleExtractPdf() {
    if (!selectedFile) return;

    setUploading(true);
    setError("");

    try {
      const data = await uploadReportApi(selectedFile);
      setFileName(data.fileName);
      setTotalPages(data.totalPages);
      setExtractedText(data.extractedText);
      setAnalysisResult(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "PDF extraction failed");
    } finally {
      setUploading(false);
    }
  }

  async function handleUploadAndAnalyze() {
    if (!selectedFile) return;

    setError("");
    setUploading(true);

    try {
      const uploadData = await uploadReportApi(selectedFile);
      setFileName(uploadData.fileName);
      setTotalPages(uploadData.totalPages);
      setExtractedText(uploadData.extractedText);
      setAnalysisResult(null);
      setUploading(false);

      setAnalyzing(true);
      const analysisData = await analyzeReportApi(
        uploadData.extractedText,
        uploadData.fileName
      );
      setAnalysisResult(analysisData);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Upload & analysis failed"
      );
    } finally {
      setUploading(false);
      setAnalyzing(false);
    }
  }

  async function handleAnalyze() {
    if (!extractedText.trim()) {
      setError("Please extract a PDF or paste report text before analyzing.");
      return;
    }

    setAnalyzing(true);
    setError("");

    try {
      const data = await analyzeReportApi(
        extractedText,
        fileName || "Uploaded Report"
      );
      setAnalysisResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analysis failed");
    } finally {
      setAnalyzing(false);
    }
  }

  function handleLoadSample() {
    setError("");
    setSelectedFile(null);
    setFileName(SAMPLE_ANALYSIS.fileName);
    setTotalPages(6);
    setExtractedText(SAMPLE_TEXT);
    setAnalysisResult(SAMPLE_ANALYSIS);
  }

  function handleReset() {
    setSelectedFile(null);
    setFileName("");
    setTotalPages(null);
    setExtractedText("");
    setAnalysisResult(null);
    setError("");
    setShowRawJson(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function handleCopySummary() {
    if (!analysisResult?.analysis.executive_summary) return;
    await navigator.clipboard.writeText(
      analysisResult.analysis.executive_summary
    );
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2000);
  }

  const analysis = analysisResult?.analysis;

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      {/* Top Navigation */}
      {/*
    <header className="border-b border-zinc-200 bg-white/80 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/80 sticky top-0 z-10">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white font-semibold">
            AI
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight">
              Report Analysis Dashboard
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Upload PDF reports, extract text, and generate structured AI
              insights
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/"
            className="rounded-lg border border-zinc-200 px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            AI Chat
          </Link>
          <button
            type="button"
            onClick={handleLoadSample}
            className="rounded-lg border border-zinc-200 px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            Load Sample
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="rounded-lg border border-zinc-200 px-3 py-1.5 text-sm font-medium text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800"
          >
            Reset
          </button>
        </div>
      </div>
    </header>
    */}

      <main className="mx-auto max-w-7xl px-6 py-8">
        {/* Error Banner */}
        {error && (
          <div
            role="alert"
            className="mb-6 flex items-start justify-between gap-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          >
            <div>
              <span className="font-semibold">Error: </span>
              {error}
            </div>
            <button
              type="button"
              onClick={() => setError("")}
              className="text-xs font-medium underline hover:no-underline"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Column: Upload & Input Controls */}
          <section className="space-y-6 lg:col-span-4">
            {/* Step 1: PDF Upload */}
            <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Step 1 · Upload PDF
                </span>
                <span className="rounded-full bg-zinc-100 px-2 py-0.5 font-mono text-[11px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                  /api/reports/upload
                </span>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition ${isDragging
                    ? "border-blue-500 bg-blue-50/60 dark:bg-blue-950/20"
                    : "border-zinc-300 hover:border-zinc-400 dark:border-zinc-700 dark:hover:border-zinc-600"
                  }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/pdf"
                  className="hidden"
                  onChange={(e) => handleFileSelect(e.target.files?.[0])}
                />
                <p className="text-sm font-medium">
                  {selectedFile
                    ? selectedFile.name
                    : "Drop a PDF report here, or click to browse"}
                </p>
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  {selectedFile
                    ? `${(selectedFile.size / 1024 / 1024).toFixed(2)} MB · Ready to extract`
                    : "PDF only · Max 10 MB"}
                </p>
              </div>

              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={handleUploadAndAnalyze}
                  disabled={!selectedFile || uploading || analyzing}
                  className="flex-1 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {uploading
                    ? "Uploading & Extracting..."
                    : analyzing
                      ? "Analyzing..."
                      : "Upload & Analyze PDF"}
                </button>
                <button
                  type="button"
                  onClick={handleExtractPdf}
                  disabled={!selectedFile || uploading || analyzing}
                  className="rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm font-medium text-zinc-700 transition hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  Extract Only
                </button>
              </div>
            </div>

            {/* Step 2: Extracted / Manual Text & Analyze Trigger */}
            <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Step 2 · Report Content
                </span>
                <span className="rounded-full bg-zinc-100 px-2 py-0.5 font-mono text-[11px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                  /api/reports/analyze
                </span>
              </div>

              <div className="mb-3">
                <label
                  htmlFor="report-name"
                  className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400"
                >
                  Report Title
                </label>
                <input
                  id="report-name"
                  type="text"
                  value={fileName}
                  onChange={(e) => setFileName(e.target.value)}
                  placeholder="e.g., Q3_Sales_Report.pdf"
                  className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-zinc-700 dark:bg-zinc-950"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-xs text-zinc-600 dark:text-zinc-400">
                  <label htmlFor="extracted-text" className="font-medium">
                    Extracted Text (or paste manually)
                  </label>
                  <span>{extractedText.length.toLocaleString()} chars</span>
                </div>
                <textarea
                  id="extracted-text"
                  rows={8}
                  value={extractedText}
                  onChange={(e) => setExtractedText(e.target.value)}
                  placeholder="Extracted PDF text will appear here, or paste report text directly..."
                  className="w-full rounded-lg border border-zinc-200 bg-zinc-50 p-3 font-mono text-xs outline-none focus:border-blue-500 dark:border-zinc-700 dark:bg-zinc-950"
                />
              </div>

              <button
                type="button"
                onClick={handleAnalyze}
                disabled={!extractedText.trim() || analyzing}
                className="mt-4 w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {analyzing ? "Analyzing Report..." : "Run AI Analysis"}
              </button>
            </div>
          </section>

          {/* Right Column: Analysis Results Dashboard */}
          <section className="space-y-6 lg:col-span-8">
            {/* Empty State */}
            {!analysis && !analyzing && (
              <div className="flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center dark:border-zinc-800 dark:bg-zinc-900/50">
                <div className="mb-3 rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                  Ready for API Integration
                </div>
                <h2 className="text-lg font-semibold">
                  No analysis generated yet
                </h2>
                <p className="mt-1 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
                  Upload a PDF on the left or paste report text and click{" "}
                  <span className="font-medium text-zinc-700 dark:text-zinc-200">
                    Run AI Analysis
                  </span>
                  . You can also click{" "}
                  <span className="font-medium text-zinc-700 dark:text-zinc-200">
                    Load Sample
                  </span>{" "}
                  to preview the dashboard layout.
                </p>
              </div>
            )}

            {/* Loading State */}
            {analyzing && (
              <div className="flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-zinc-200 bg-white p-10 text-center dark:border-zinc-800 dark:bg-zinc-900">
                <div className="mb-4 h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
                <h2 className="text-base font-semibold">
                  Analyzing report with AI...
                </h2>
                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                  Extracting key findings, trends, risks, and recommendations.
                </p>
              </div>
            )}

            {/* Results State */}
            {analysis && !analyzing && (
              <>
                {/* KPI / Metadata Strip */}
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <StatCard
                    label="Key Findings"
                    value={analysis.key_findings?.length ?? 0}
                  />
                  <StatCard
                    label="Trends"
                    value={analysis.trends_and_patterns?.length ?? 0}
                  />
                  <StatCard
                    label="Risks"
                    value={analysis.problems_and_risks?.length ?? 0}
                  />
                  <StatCard
                    label="Recommendations"
                    value={analysis.recommendations?.length ?? 0}
                  />
                </div>

                {/* Executive Summary */}
                <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-semibold">
                        Executive Summary
                      </h2>
                      {analysisResult?.model && (
                        <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 font-mono text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                          {analysisResult.model}
                        </span>
                      )}
                      {totalPages !== null && (
                        <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                          {totalPages} pages
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleCopySummary}
                      className="rounded-lg border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    >
                      {copiedSummary ? "Copied" : "Copy"}
                    </button>
                  </div>

                  <p className="leading-relaxed text-sm text-zinc-700 dark:text-zinc-300">
                    {analysis.executive_summary}
                  </p>
                </div>

                {/* 4-Quadrant Insight Cards */}
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  <InsightListCard
                    title="Key Findings"
                    items={analysis.key_findings}
                    accent="blue"
                  />
                  <InsightListCard
                    title="Trends & Patterns"
                    items={analysis.trends_and_patterns}
                    accent="violet"
                  />
                  <InsightListCard
                    title="Problems & Risks"
                    items={analysis.problems_and_risks}
                    accent="amber"
                  />
                  <InsightListCard
                    title="Recommendations"
                    items={analysis.recommendations}
                    accent="emerald"
                  />
                </div>

                {/* Raw JSON Inspector */}
                <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                  <button
                    type="button"
                    onClick={() => setShowRawJson((prev) => !prev)}
                    className="flex w-full items-center justify-between text-sm font-medium text-zinc-700 dark:text-zinc-300"
                  >
                    <span>Raw API Response JSON</span>
                    <span className="text-xs text-zinc-500">
                      {showRawJson ? "Hide" : "Show"}
                    </span>
                  </button>

                  {showRawJson && (
                    <pre className="mt-4 max-h-80 overflow-auto rounded-xl bg-zinc-950 p-4 font-mono text-xs text-zinc-200">
                      {JSON.stringify(analysisResult, null, 2)}
                    </pre>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

// ============================================================================
// Reusable Subcomponents
// ============================================================================

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
        {label}
      </p>
      <p className="mt-1 text-2xl font-bold tracking-tight">{value}</p>
    </div>
  );
}

const ACCENT_STYLES = {
  blue: "bg-blue-500",
  violet: "bg-violet-500",
  amber: "bg-amber-500",
  emerald: "bg-emerald-500",
} as const;

function InsightListCard({
  title,
  items,
  accent,
}: {
  title: string;
  items?: string[];
  accent: keyof typeof ACCENT_STYLES;
}) {
  const safeItems = Array.isArray(items) ? items : [];

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <div className="mb-3 flex items-center gap-2">
        <span className={`h-2.5 w-2.5 rounded-full ${ACCENT_STYLES[accent]}`} />
        <h3 className="text-sm font-semibold">{title}</h3>
      </div>

      {safeItems.length === 0 ? (
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          No items returned.
        </p>
      ) : (
        <ul className="space-y-2.5 text-sm text-zinc-700 dark:text-zinc-300">
          {safeItems.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2.5">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-zinc-400 dark:bg-zinc-600" />
              <span className="leading-relaxed">{item}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
