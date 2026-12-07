
import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

const MODEL =
    process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

let geminiClient: GoogleGenAI | null = null;

function getGeminiClient() {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
        throw new Error(
            "GEMINI_API_KEY is missing. Check your .env.local file."
        );
    }

    if (!geminiClient) {
        geminiClient = new GoogleGenAI({
            apiKey: apiKey,
        });
    }

    return geminiClient;
}

// Categories supported by our analyzer
const CATEGORIES = [
    "financial",
    "business",
    "social_media",
    "marketing",
    "sales",
    "hr",
    "operations",
    "market_research",
    "project",
    "research",
    "technical",
    "education",
    "other",
] as const;

// Send a prompt to Ollama and receive JSON

async function generateJson(
    prompt: string,
    maxTokens: number
): Promise<any> {

    console.log("[Gemini] Request started");

    const startTime = Date.now();

    try {

        const ai = getGeminiClient();

        const response = await ai.models.generateContent({

            model: MODEL,

            contents: prompt,

            config: {

                temperature: 0.2,

                maxOutputTokens: maxTokens,

                responseMimeType: "application/json",

            },

        });

        const responseText = response.text;

        if (!responseText || !responseText.trim()) {
            throw new Error(
                "Gemini returned an empty response."
            );
        }

        let parsedResponse;

        try {

            parsedResponse = JSON.parse(responseText);

        } catch {

            throw new Error(
                "Gemini returned invalid JSON: " +
                responseText.slice(0, 500)
            );

        }

        console.log(
            `[Gemini] Completed in ${((Date.now() - startTime) / 1000).toFixed(1)
            } seconds`
        );

        return parsedResponse;

    } catch (error) {

        console.error("[Gemini] API error:", error);

        throw error;

    }

}

// Convert AI output into a consistent array
function normalizeArray(value: unknown): string[] {
    if (Array.isArray(value)) {
        return value.filter(
            (item): item is string =>
                typeof item === "string" &&
                item.trim().length > 0
        );
    }

    if (typeof value === "string" && value.trim()) {
        return [value];
    }

    return [];
}

export async function POST(request: Request) {

    try {

        // STEP 1: Read request body

        const rawBody = await request.text();

        if (!rawBody.trim()) {
            return NextResponse.json(
                { error: "Request body is empty." },
                { status: 400 }
            );
        }

        let body;

        try {
            body = JSON.parse(rawBody);
        } catch {
            return NextResponse.json(
                { error: "Invalid JSON request." },
                { status: 400 }
            );
        }

        const { extractedText, fileName } = body;

        if (
            typeof extractedText !== "string" ||
            !extractedText.trim()
        ) {
            return NextResponse.json(
                { error: "Extracted report text is required." },
                { status: 400 }
            );
        }

        // Limit text for the initial prototype
        const reportText = extractedText.slice(0, 12000);


        // STEP 2: AUTOMATIC REPORT CLASSIFICATION

        const classificationPrompt = `
You are a document classification expert.

Read the report and identify its PRIMARY subject.

Choose exactly one category from this list:

financial
business
social_media
marketing
sales
hr
operations
market_research
project
research
technical
education
other

Do not classify based only on the file name.
Use the actual content of the report.

Return JSON only using this structure:

{
    "category": "one category from the list",
    "subcategory": "more specific report subject",
    "confidence": "high, medium, or low",
    "reason": "short explanation for the classification"
}

REPORT CONTENT:

${reportText}
`;

        console.time("AI Classification");

        const classification = await generateJson(classificationPrompt, 150);

        console.timeEnd("AI Classification");

        const rawCategory = String(
            classification.category || "other"
        ).toLowerCase();

        const category = CATEGORIES.find(
            item => item === rawCategory
        ) || "other";


        // STEP 3: CATEGORY-SPECIFIC ANALYSIS INSTRUCTIONS

        const domainInstructions: Record<string, string> = {

            financial: `
Analyze financial performance.
Focus on revenue, expenses, profit, margins,
budgets, financial changes, cash flow and financial risks.
`,

            business: `
Analyze overall business performance.
Focus on performance indicators, growth,
efficiency, business challenges and opportunities.
`,

            social_media: `
Analyze social media performance.
Focus on followers, audience growth, reach,
impressions, engagement, engagement rate,
likes, comments, shares, saves, views,
content performance and audience behavior.
Compare platforms when the report contains data
for multiple platforms.
`,

            marketing: `
Analyze marketing performance.
Focus on campaign performance, audience reach,
conversions, leads, customer acquisition,
advertising effectiveness and marketing ROI.
`,

            sales: `
Analyze sales performance.
Focus on sales volume, revenue, conversion rates,
sales growth, customer acquisition,
product performance and sales trends.
`,

            hr: `
Analyze human resource performance.
Focus on employee retention, turnover,
attendance, recruitment, workforce productivity,
employee performance and staffing trends.
`,

            operations: `
Analyze operational performance.
Focus on productivity, efficiency,
process performance, resource utilization,
quality, delays and operational risks.
`,

            market_research: `
Analyze market research.
Focus on market trends, customer preferences,
consumer behavior, competitors,
market opportunities and changing demand.
`,

            project: `
Analyze project performance.
Focus on milestones, progress, timelines,
deliverables, resource allocation,
delays, dependencies and project risks.
`,

            research: `
Analyze research findings.
Focus on objectives, methodology,
evidence, findings, patterns,
limitations and conclusions.
`,

            technical: `
Analyze technical reports.
Focus on system performance, technical findings,
reliability, defects, limitations,
performance indicators and technical risks.
`,

            education: `
Analyze educational reports.
Focus on student performance, learning outcomes,
attendance, assessment results,
progress and educational trends.
`,

            other: `
Analyze the report according to its actual subject.
Identify important information, findings,
changes, patterns, limitations and opportunities.
`
        };



        // STEP 4: GENERATE ANALYSIS, METRICS AND CHARTS TOGETHER

        const combinedPrompt = `
You are a professional universal report analyst.

REPORT CATEGORY:
${category}

REPORT CONTENT:
${reportText}

DOMAIN INSTRUCTIONS:
${domainInstructions[category]}

Analyze this report and return valid JSON only.

Use exactly this structure:

{
    "analysis": {
        "executive_summary": "Detailed report summary.",

        "key_findings": [
            "Important finding supported by the report."
        ],

        "trends_and_patterns": [
            "Trend supported by the report."
        ],

        "problems_and_risks": [
            "Risk supported by the report."
        ],

        "opportunities": [
            "Opportunity supported by the report."
        ],

        "recommendations": [
            "Actionable recommendation."
        ]
    },

    "key_metrics": [
        {
            "label": "Metric name",
            "value": 100,
            "unit": "users",
            "description": "Metric explanation."
        }
    ],

    "charts": [
        {
            "title": "Chart title",
            "chartType": "line",
            "xKey": "month",
            "series": [
                {
                    "dataKey": "followers",
                    "label": "Followers"
                }
            ],
            "data": [
                {
                    "month": "January",
                    "followers": 100
                }
            ]
        }
    ]
}

IMPORTANT RULES:

1. Use only facts and numbers in the report.
2. Never invent metrics or measurements.
3. Generate 3 to 6 findings when supported.
4. Generate useful trends and patterns.
5. Identify actual problems and potential risks.
6. Provide practical recommendations.
7. Create KPI metrics only when supported by the report.
8. Create charts only when sufficient data exists.
9. Use line charts for time-based trends.
10. Use bar charts for category comparisons.
11. Do not create empty charts.
12. Do not invent missing dates or values.
13. Clearly mention unavailable information.
14. Keep explanations informative but concise.
15. Return JSON only.
`;

        console.time("AI Analysis + Visualization");

        const combinedData = await generateJson(combinedPrompt, 3000);

        console.timeEnd("AI Analysis + Visualization");

        // Separate the response into its components

        const rawAnalysis =
            typeof combinedData.analysis === "object" &&
                combinedData.analysis !== null
                ? (combinedData.analysis as Record<string, unknown>)
                : {};

        const visualizationData = combinedData;


        // STEP 5: NORMALIZE THE AI RESPONSE

        const keyMetrics = Array.isArray(
            visualizationData.key_metrics
        )
            ? visualizationData.key_metrics.filter(
                (metric: unknown): metric is {
                    label: string;
                    value: number;
                    unit?: string;
                    description?: string;
                } =>
                    typeof metric === "object" &&
                    metric !== null &&
                    typeof (metric as Record<string, unknown>).label === "string" &&
                    typeof (metric as Record<string, unknown>).value === "number" &&
                    Number.isFinite((metric as Record<string, unknown>).value)
            )
            : [];

        const allowedChartTypes = ["line", "bar"];

        const charts = Array.isArray(visualizationData.charts)
            ? visualizationData.charts.filter(
                (chart: unknown): chart is {
                    title: string;
                    chartType: "line" | "bar";
                    xKey: string;
                    series: { dataKey: string; label: string }[];
                    data: Record<string, unknown>[];
                } => {
                    if (typeof chart !== "object" || chart === null) {
                        return false;
                    }
                    const c = chart as Record<string, unknown>;
                    return (
                        typeof c.title === "string" &&
                        typeof c.chartType === "string" &&
                        allowedChartTypes.includes(c.chartType) &&
                        typeof c.xKey === "string" &&
                        Array.isArray(c.series) &&
                        c.series.length > 0 &&
                        Array.isArray(c.data) &&
                        c.data.length > 0 &&
                        c.series.every(
                            (series: unknown) =>
                                typeof series === "object" &&
                                series !== null &&
                                typeof (series as Record<string, unknown>).dataKey === "string" &&
                                typeof (series as Record<string, unknown>).label === "string"
                        )
                    );
                }
            )
            : [];



        // STEP 5: NORMALIZE THE AI RESPONSE

        const analysis = {

            executive_summary:
                typeof rawAnalysis.executive_summary === "string"
                    ? rawAnalysis.executive_summary
                    : "Summary unavailable.",

            key_findings: normalizeArray(
                rawAnalysis.key_findings
            ),

            trends_and_patterns: normalizeArray(
                rawAnalysis.trends_and_patterns
            ),

            problems_and_risks: normalizeArray(
                rawAnalysis.problems_and_risks
            ),

            opportunities: normalizeArray(
                rawAnalysis.opportunities
            ),

            recommendations: normalizeArray(
                rawAnalysis.recommendations
            ),
        };


        // STEP 6: RETURN FINAL RESULT

        return NextResponse.json({

            success: true,

            fileName: fileName || "Uploaded Report",

            model: MODEL,

            reportType: {
                category,
                subcategory:
                    classification.subcategory || "Not specified",
                confidence:
                    classification.confidence || "unknown",
                reason:
                    classification.reason || "Not provided",
            },

            key_metrics: keyMetrics,

            charts: charts,

            analysis,

        });

    } catch (error) {

        console.error("Report analysis error:", error);

        return NextResponse.json(
            {
                error: "Unable to analyze report",

                details:
                    error instanceof Error
                        ? error.message
                        : "Unknown error",
            },
            { status: 500 }
        );
    }
}
