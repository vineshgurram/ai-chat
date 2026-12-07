
import { NextResponse } from "next/server";
import { getData } from "pdf-parse/worker";
import { PDFParse } from "pdf-parse";
import * as XLSX from "xlsx";

PDFParse.setWorker(getData());

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_EXTRACTED_CHARS = 12000;
const MAX_ROWS_PER_SHEET = 300;
const MAX_SHEETS = 20;

export async function POST(request: Request) {
    let parser: PDFParse | undefined;

    try {
        const formData = await request.formData();
        const file = formData.get("file");

        if (!(file instanceof File)) {
            return NextResponse.json(
                { error: "Please select a file." },
                { status: 400 }
            );
        }

        if (file.size === 0) {
            return NextResponse.json(
                { error: "The uploaded file is empty." },
                { status: 400 }
            );
        }

        if (file.size > MAX_FILE_SIZE) {
            return NextResponse.json(
                { error: "File must be smaller than 10 MB." },
                { status: 413 }
            );
        }

        const extension = file.name
            .toLowerCase()
            .split(".")
            .pop();

        const buffer = Buffer.from(
            await file.arrayBuffer()
        );

        // PDF FILE PROCESSING
        if (extension === "pdf") {
            parser = new PDFParse({
                data: buffer,
                useWorkerFetch: false,
                isEvalSupported: false,
            });

            const result = await parser.getText();

            const extractedText = result.text.slice(
                0,
                MAX_EXTRACTED_CHARS
            );

            return NextResponse.json({
                success: true,
                fileName: file.name,
                fileType: "pdf",
                totalPages: result.total,
                extractedText,
                truncated:
                    result.text.length > MAX_EXTRACTED_CHARS,
            });
        }

        // EXCEL FILE PROCESSING
        if (
            extension === "xlsx" ||
            extension === "xls"
        ) {
            const workbook = XLSX.read(buffer, {
                type: "buffer",
                cellDates: true,
            });

            const sheetNames = workbook.SheetNames;

            if (sheetNames.length === 0) {
                return NextResponse.json(
                    { error: "No worksheets found in Excel file." },
                    { status: 400 }
                );
            }

            const extractedSheets: string[] = [];

            for (
                const sheetName of sheetNames.slice(
                    0,
                    MAX_SHEETS
                )
            ) {
                const worksheet = workbook.Sheets[sheetName];

                const rows = XLSX.utils.sheet_to_json(
                    worksheet,
                    {
                        header: 1,
                        raw: false,
                        defval: "",
                    }
                ) as unknown[][];

                if (rows.length === 0) {
                    continue;
                }

                const formattedRows = rows
                    .slice(0, MAX_ROWS_PER_SHEET)
                    .map((row) =>
                        row
                            .map((cell) =>
                                String(cell ?? "")
                                    .replace(/\s+/g, " ")
                                    .trim()
                            )
                            .join(" | ")
                    )
                    .filter((line) => line.replace(/[|\s]/g, "").length > 0);

                extractedSheets.push(
                    `WORKSHEET: ${sheetName}\n` +
                    formattedRows.join("\n")
                );
            }

            const fullText = extractedSheets.join(
                "\n\n--------------------\n\n"
            );

            const extractedText = fullText.slice(
                0,
                MAX_EXTRACTED_CHARS
            );

            const truncated =
                fullText.length > MAX_EXTRACTED_CHARS ||
                sheetNames.length > MAX_SHEETS ||
                sheetNames.some((name) => {
                    const sheet = workbook.Sheets[name];
                    const rows = XLSX.utils.sheet_to_json(
                        sheet,
                        { header: 1 }
                    );
                    return rows.length > MAX_ROWS_PER_SHEET;
                });

            if (!extractedText.trim()) {
                return NextResponse.json(
                    { error: "No readable spreadsheet data found." },
                    { status: 400 }
                );
            }

            return NextResponse.json({
                success: true,
                fileName: file.name,
                fileType: "excel",
                totalSheets: sheetNames.length,
                sheetNames,
                extractedText,
                truncated,
            });
        }

        return NextResponse.json(
            {
                error: "Unsupported file type. Upload PDF, XLSX or XLS.",
            },
            { status: 400 }
        );

    } catch (error) {
        console.error("File extraction error:", error);

        return NextResponse.json(
            {
                error: "Unable to process file.",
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
