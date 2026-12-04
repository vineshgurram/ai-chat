
import { NextResponse } from "next/server";

// Import worker BEFORE PDFParse
import { getData } from "pdf-parse/worker";
import { PDFParse } from "pdf-parse";

// Configure PDF.js worker
PDFParse.setWorker(getData());


export async function POST(request: Request) {
    let parser: PDFParse | undefined;

    try {
        const formData = await request.formData();
        const file = formData.get("file");

        if (!(file instanceof File)) {
            return NextResponse.json(
                { error: "Please upload a PDF file" },
                { status: 400 }
            );
        }

        if (file.type !== "application/pdf") {
            return NextResponse.json(
                { error: "Only PDF files are supported" },
                { status: 400 }
            );
        }

        if (file.size > 10 * 1024 * 1024) {
            return NextResponse.json(
                { error: "PDF must be smaller than 10 MB" },
                { status: 413 }
            );
        }

        const buffer = Buffer.from(
            await file.arrayBuffer()
        );

        parser = new PDFParse({
            data: buffer,
            useWorkerFetch: false,
            isEvalSupported: false,
        });

        const result = await parser.getText();

        return NextResponse.json({
            success: true,
            fileName: file.name,
            totalPages: result.total,
            extractedText: result.text,
        });

    } catch (error) {
        console.error("PDF extraction error:", error);

        return NextResponse.json(
            {
                error: "Unable to process PDF",
                details:
                    error instanceof Error
                        ? error.message
                        : String(error),
            },
            { status: 500 }
        );

    } finally {
        await parser?.destroy();
    }
}
