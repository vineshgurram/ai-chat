
"use client";

import { useState } from "react";
import pptxgen from "pptxgenjs";
import { jsPDF } from "jspdf";

import {
    ResponsiveContainer,
    LineChart,
    Line,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
} from "recharts";

interface KeyMetric {
    label: string;
    value: number;
    unit: string;
    description: string;
}

interface ChartSeries {
    dataKey: string;
    label: string;
}

interface ReportChart {
    title: string;
    chartType: "line" | "bar";
    xKey: string;
    series: ChartSeries[];
    data: Record<string, string | number>[];
}

interface ReportType {
    category: string;
    subcategory: string;
    confidence: string;
    reason: string;
}

interface Analysis {
    executive_summary: string;
    key_findings: string[];
    trends_and_patterns: string[];
    problems_and_risks: string[];
    recommendations: string[];
    opportunities: string[];
}

export default function Home() {
    const [clientName, setClientName] = useState("");
    const [reportingPeriod, setReportingPeriod] = useState("");
    const [file, setFile] = useState<File | null>(null);
    const [loading, setLoading] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [analysis, setAnalysis] = useState<Analysis | null>(null);
    const [error, setError] = useState("");

    const [reportType, setReportType] =
        useState<ReportType | null>(null);

    const [keyMetrics, setKeyMetrics] =
        useState<KeyMetric[]>([]);

    const [charts, setCharts] =
        useState<ReportChart[]>([]);

    async function handleAnalyze() {
        if (!file) {
            setError("Please select a PDF or Excel file first.");
            return;
        }

        try {
            setLoading(true);
            setError("");
            setAnalysis(null);
            setReportType(null);
            setKeyMetrics([]);
            setCharts([]);

            // Step 1: Upload PDF and extract its text
            setUploading(true);

            const formData = new FormData();
            formData.append("file", file);

            const uploadResponse = await fetch("/api/reports/upload", {
                method: "POST",
                body: formData,
            });

            const uploadData = await uploadResponse.json();

            if (!uploadResponse.ok) {
                throw new Error(uploadData.error || "PDF upload failed.");
            }

            setUploading(false);

            // Step 2: Send extracted text to AI
            const analyzeResponse = await fetch("/api/reports/analyze", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    fileName: uploadData.fileName,
                    extractedText: uploadData.extractedText,
                }),
            });

            const analyzeData = await analyzeResponse.json();

            if (!analyzeResponse.ok) {
                throw new Error(
                    analyzeData.details ||
                    analyzeData.error ||
                    "Report analysis failed."
                );
            }

            setAnalysis(analyzeData.analysis);

            setReportType(analyzeData.reportType);

            setKeyMetrics(
                Array.isArray(analyzeData.key_metrics)
                    ? analyzeData.key_metrics
                    : []
            );

            setCharts(
                Array.isArray(analyzeData.charts)
                    ? analyzeData.charts
                    : []
            );
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Something went wrong."
            );
        } finally {
            setLoading(false);
            setUploading(false);
        }
    }

    function renderSection(title: string, items: string[]) {
        return (
            <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
                <h2 className="mb-4 text-lg font-semibold text-gray-900">
                    {title}
                </h2>

                {items && items.length > 0 ? (
                    <ul className="list-disc space-y-3 pl-5 text-gray-700">
                        {items.map((item, index) => (
                            <li key={index}>{item}</li>
                        ))}
                    </ul>
                ) : (
                    <p className="text-sm text-gray-500">
                        No information available.
                    </p>
                )}
            </div>
        );
    }

    return (
        <main className="min-h-screen bg-gray-50 px-4 py-10 text-gray-900 sm:px-8">
            <div className="mx-auto max-w-5xl">

                {/* Header */}
                <header className="mb-10 text-center">
                    <div className="mb-3 inline-flex rounded-full bg-blue-100 px-4 py-2 text-sm font-medium text-blue-700">
                        Powered by Local AI · Ollama
                    </div>

                    <h1 className="text-4xl font-bold tracking-tight">
                        AI Report Analyzer
                    </h1>

                    <p className="mt-3 text-gray-600">
                        Upload your business report and let AI analyze it.
                    </p>
                </header>

                {/* Upload Section */}
                <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8">
                    <h2 className="mb-2 text-xl font-semibold">
                        Upload Your Report
                    </h2>

                    <p className="mb-6 text-sm text-gray-500">
                        Select a PDF or Excel document (maximum 10 MB).
                    </p>

                    <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-300 bg-gray-50 p-10 text-center transition hover:border-blue-500 hover:bg-blue-50">
                        <span className="mb-3 text-4xl">📄</span>

                        <span className="font-medium">
                            {file ? file.name : "Click to select a PDF or Excel file"}
                        </span>

                        <span className="mt-2 text-sm text-gray-500">
                            Supported formats: PDF, XLSX and XLS
                        </span>

                        <input
                            type="file"
                            accept=".pdf,.xlsx,.xls,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                            className="hidden"
                            onChange={(event) => {
                                const selectedFile = event.target.files?.[0];

                                setAnalysis(null);
                                setReportType(null);
                                setKeyMetrics([]);
                                setCharts([]);
                                setError("");

                                if (!selectedFile) {
                                    setFile(null);
                                    return;
                                }

                                const fileName = selectedFile.name.toLowerCase();

                                const isPdf = fileName.endsWith(".pdf");
                                const isExcel =
                                    fileName.endsWith(".xlsx") ||
                                    fileName.endsWith(".xls");

                                if (!isPdf && !isExcel) {
                                    setFile(null);
                                    setError("Please select a PDF, XLSX or XLS file.");
                                    event.target.value = "";
                                    return;
                                }

                                if (selectedFile.size > 10 * 1024 * 1024) {
                                    setFile(null);
                                    setError("File size must not exceed 10 MB.");
                                    event.target.value = "";
                                    return;
                                }

                                setFile(selectedFile);
                            }}
                        />
                    </label>

                    {file && (
                        <div className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-700">
                            Selected: {file.name}
                        </div>
                    )}

                    {error && (
                        <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                            {error}
                        </div>
                    )}

                    <button
                        onClick={handleAnalyze}
                        disabled={!file || loading}
                        className="mt-6 w-full rounded-xl bg-blue-600 px-6 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-400"
                    >
                        {uploading
                            ? "Uploading and extracting file..."
                            : loading
                                ? "AI is analyzing your report..."
                                : "Analyze Report"}
                    </button>

                    {loading && (
                        <p className="mt-3 text-center text-sm text-gray-500">
                            This may take a few minutes while your local AI processes the report.
                        </p>
                    )}
                </section>


                {/* Report Category */}
                {reportType && (
                    <div className="mt-8 rounded-xl border border-blue-200 bg-blue-50 p-5">
                        <p className="text-sm text-blue-700">
                            Automatically detected report category
                        </p>

                        <h2 className="mt-1 text-xl font-bold capitalize text-blue-950">
                            {reportType.subcategory || reportType.category?.replaceAll("_", " ")}
                        </h2>

                        <p className="mt-2 text-sm text-blue-800">
                            Confidence: {reportType.confidence}
                        </p>
                    </div>
                )}

                {/* KPI Cards */}
                {keyMetrics.length > 0 && (
                    <section className="mt-8 space-y-4">
                        <h2 className="text-2xl font-bold">
                            Key Performance Indicators
                        </h2>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {keyMetrics.map((metric, index) => (
                                <div
                                    key={index}
                                    className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
                                >
                                    <p className="text-sm text-gray-500">
                                        {metric.label}
                                    </p>

                                    <p className="mt-2 text-3xl font-bold text-blue-700">
                                        {metric.value.toLocaleString()}{metric.unit ? ` ${metric.unit}` : ""}
                                    </p>

                                    <p className="mt-2 text-xs text-gray-500">
                                        {metric.description}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </section>
                )}

                {/* Dynamic Charts */}
                {charts.length > 0 && (
                    <section className="mt-8 space-y-6">
                        <h2 className="text-2xl font-bold">
                            Performance Trends and Charts
                        </h2>

                        {charts.map((chart, chartIndex) => (
                            <div
                                key={chartIndex}
                                className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
                            >
                                <h3 className="mb-6 text-lg font-semibold">
                                    {chart.title}
                                </h3>

                                <div className="h-80 w-full">
                                    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                                        {chart.chartType === "bar" ? (
                                            <BarChart data={chart.data} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
                                                <CartesianGrid strokeDasharray="3 3" />

                                                <XAxis dataKey={chart.xKey} tick={{ fontSize: 12 }} />

                                                <YAxis tick={{ fontSize: 12 }} />

                                                <Tooltip />

                                                <Legend />

                                                {chart.series.map((series, index) => (
                                                    <Bar
                                                        key={series.dataKey}
                                                        dataKey={series.dataKey}
                                                        name={series.label}
                                                        fill={[
                                                            "#2563eb",
                                                            "#16a34a",
                                                            "#9333ea",
                                                            "#ea580c",
                                                            "#0891b2",
                                                        ][index % 5]}
                                                    />
                                                ))}
                                            </BarChart>
                                        ) : (
                                            <LineChart data={chart.data} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
                                                <CartesianGrid strokeDasharray="3 3" />

                                                <XAxis dataKey={chart.xKey} tick={{ fontSize: 12 }} />

                                                <YAxis tick={{ fontSize: 12 }} />

                                                <Tooltip />

                                                <Legend />

                                                {chart.series.map((series, index) => (
                                                    <Line
                                                        key={series.dataKey}
                                                        type="monotone"
                                                        dataKey={series.dataKey}
                                                        name={series.label}
                                                        stroke={[
                                                            "#2563eb",
                                                            "#16a34a",
                                                            "#9333ea",
                                                            "#ea580c",
                                                            "#0891b2",
                                                            "#db2777",
                                                            "#64748b",
                                                        ][index % 7]}
                                                        strokeWidth={2}
                                                        dot={{ r: 4 }}
                                                    />
                                                ))}
                                            </LineChart>
                                        )}
                                    </ResponsiveContainer>
                                </div>
                            </div>
                        ))}
                    </section>
                )}

                {/* Client Report Details */}
                {analysis && (
                    <section className="mt-8 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">

                        <h2 className="mb-2 text-xl font-semibold">
                            Prepare Client Report
                        </h2>

                        <p className="mb-5 text-sm text-gray-500">
                            Enter the details that should appear on your presentation
                            and PDF report.
                        </p>

                        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">

                            <div>
                                <label className="mb-2 block text-sm font-medium">
                                    Client / Company Name
                                </label>

                                <input
                                    type="text"
                                    value={clientName}
                                    onChange={(event) => setClientName(event.target.value)}
                                    placeholder="Enter client or company name"
                                    className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-blue-500"
                                />
                            </div>

                            <div>
                                <label className="mb-2 block text-sm font-medium">
                                    Reporting Period
                                </label>

                                <input
                                    type="text"
                                    value={reportingPeriod}
                                    onChange={(event) => setReportingPeriod(event.target.value)}
                                    placeholder="e.g. October 2026"
                                    className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-blue-500"
                                />
                            </div>

                        </div>

                    </section>
                )}


                {/* Analysis Results */}
                {analysis && (
                    <section className="mt-10 space-y-6">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <h2 className="text-2xl font-bold">
                                Analysis Results
                            </h2>

                            <span className="rounded-full bg-green-100 px-4 py-2 text-sm font-medium text-green-700">
                                Analysis Complete
                            </span>
                        </div>

                        {/* Executive Summary */}
                        <div className="rounded-xl border border-blue-200 bg-blue-50 p-6">
                            <h2 className="mb-3 text-lg font-semibold text-blue-900">
                                Executive Summary
                            </h2>

                            <p className="leading-7 text-gray-700">
                                {analysis.executive_summary}
                            </p>
                        </div>

                        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                            {renderSection("Key Findings", analysis.key_findings)}

                            {renderSection(
                                "Trends and Patterns",
                                analysis.trends_and_patterns
                            )}

                            {renderSection(
                                "Problems and Risks",
                                analysis.problems_and_risks
                            )}

                            {renderSection(
                                "Recommendations",
                                analysis.recommendations
                            )}
                        </div>

                        {renderSection(
                            "Opportunities",
                            analysis.opportunities
                        )}

                    </section>
                )}


                {/* Footer */}
                <footer className="mt-12 text-center text-sm text-gray-500">
                    AI Report Analyzer · Built with Next.js and Ollama
                </footer>

            </div>
        </main>
    );
}
