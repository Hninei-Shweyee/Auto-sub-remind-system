import { parse } from "csv-parse/sync";
import ExcelJS from "exceljs";

const REQUIRED_COLUMNS = [
  "facebook name",
  "date",
  "due date",
  "duration",
  "type"
];

const OUTPUT_FIELDS = [
  "facebookName",
  "date",
  "dueDate",
  "duration",
  "type",
  "dueIn"
];

export async function getFollowups({ sheetLink, selectedDate, uploadedFile }) {
  validateSelectedDate(selectedDate);

  if (!sheetLink && !uploadedFile) {
    throw createError("Please paste a sheet link or upload an Excel/CSV file.", 400);
  }

  const rows = uploadedFile
    ? await parseUploadedFile(uploadedFile)
    : await parseRowsFromLink(sheetLink);

  validateColumns(rows);

  const customers = rows
    .map(normalizeRow)
    .filter((customer) => customer.dueDate === selectedDate)
    .map((customer) => pickOutputFields(customer));

  return {
    success: true,
    count: customers.length,
    customers
  };
}

function validateSelectedDate(selectedDate) {
  if (!selectedDate || !/^\d{4}-\d{2}-\d{2}$/.test(selectedDate)) {
    throw createError("Selected date must use YYYY-MM-DD format.", 400);
  }

  const date = new Date(`${selectedDate}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || formatDate(date) !== selectedDate) {
    throw createError("Selected date is not a real calendar date.", 400);
  }
}

async function parseRowsFromLink(sheetLink) {
  const downloadUrl = convertToDownloadUrl(sheetLink);

  let response;
  try {
    response = await fetch(downloadUrl);
  } catch {
    throw createError("Could not read the sheet link. Make sure it is publicly shared.", 400);
  }

  if (!response.ok) {
    throw createError("The sheet link could not be downloaded. Check sharing permissions.", 400);
  }

  const contentType = response.headers.get("content-type") || "";
  const arrayBuffer = await response.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  if (contentType.includes("csv") || downloadUrl.includes("format=csv") || downloadUrl.endsWith(".csv")) {
    return parseCsv(buffer.toString("utf8"));
  }

  return parseWorkbook(buffer);
}

async function parseUploadedFile(file) {
  const fileName = file.originalname.toLowerCase();

  if (fileName.endsWith(".csv")) {
    return parseCsv(file.buffer.toString("utf8"));
  }

  if (fileName.endsWith(".xlsx")) {
    return parseWorkbook(file.buffer);
  }

  throw createError("Unsupported file type. Please upload .xlsx or .csv.", 400);
}

function parseCsv(csvText) {
  try {
    return parse(csvText, {
      columns: true,
      skip_empty_lines: true,
      trim: true
    });
  } catch {
    throw createError("Could not parse the CSV file. Check the header row and values.", 400);
  }
}

async function parseWorkbook(buffer) {
  try {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);
    const worksheet = workbook.worksheets[0];

    if (!worksheet) {
      throw new Error("No sheets found");
    }

    const headers = [];
    worksheet.getRow(1).eachCell({ includeEmpty: true }, (cell, columnNumber) => {
      headers[columnNumber] = cleanText(cell.value);
    });

    const rows = [];
    worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      if (rowNumber === 1) {
        return;
      }

      const record = {};
      headers.forEach((header, columnNumber) => {
        if (header) {
          record[header] = cellToText(row.getCell(columnNumber).value);
        }
      });
      rows.push(record);
    });

    return rows;
  } catch {
    throw createError("Could not parse the Excel file. Check that the file is valid.", 400);
  }
}

function cellToText(value) {
  if (!value) {
    return "";
  }

  if (value instanceof Date) {
    return formatDate(value);
  }

  if (typeof value === "object") {
    if (value.text) {
      return cleanText(value.text);
    }

    if (value.result) {
      return cleanText(value.result);
    }

    if (value.richText) {
      return value.richText.map((part) => part.text).join("").trim();
    }
  }

  return cleanText(value);
}

function convertToDownloadUrl(sheetLink) {
  if (!sheetLink || typeof sheetLink !== "string") {
    throw createError("Sheet link is required when no file is uploaded.", 400);
  }

  let url;
  try {
    url = new URL(sheetLink.trim());
  } catch {
    throw createError("Invalid link. Please paste a valid Excel or Google Sheets URL.", 400);
  }

  // Google Sheets shared links need to be converted into a CSV export URL.
  if (url.hostname.includes("docs.google.com") && url.pathname.includes("/spreadsheets/")) {
    const idMatch = url.pathname.match(/\/spreadsheets\/d\/([^/]+)/);
    if (!idMatch) {
      throw createError("Could not find the Google Sheet ID in the link.", 400);
    }

    const gid = url.hash.match(/gid=(\d+)/)?.[1] || "0";
    return `https://docs.google.com/spreadsheets/d/${idMatch[1]}/export?format=csv&gid=${gid}`;
  }

  return url.toString();
}

function validateColumns(rows) {
  if (!rows.length) {
    throw createError("The sheet is empty.", 400);
  }

  const firstRowColumns = Object.keys(rows[0]).map((column) => normalizeColumnName(column));
  const missingColumns = REQUIRED_COLUMNS.filter(
    (column) => !firstRowColumns.includes(normalizeColumnName(column))
  );

  if (missingColumns.length) {
    throw createError(`Missing required columns: ${missingColumns.join(", ")}`, 400);
  }
}

function normalizeRow(row) {
  const dueDate = normalizeDate(getColumnValue(row, "due date"));

  return {
    facebookName: cleanText(getColumnValue(row, "facebook name")),
    date: normalizeDate(getColumnValue(row, "date")),
    dueDate,
    duration: cleanText(getColumnValue(row, "duration")),
    type: cleanText(getColumnValue(row, "type")),
    dueIn: calculateDueIn(normalizeDate(getColumnValue(row, "date")), dueDate)
  };
}

function calculateDueIn(date, dueDate) {
  if (!date || !dueDate) {
    return "";
  }

  const start = new Date(`${date}T00:00:00Z`);
  const end = new Date(`${dueDate}T00:00:00Z`);
  const days = Math.round((end - start) / 86400000);
  const absoluteDays = Math.abs(days);
  const label = absoluteDays === 1 ? "Day" : "Days";

  if (days === 0) {
    return "Today";
  }

  if (days < 0) {
    return `Overdue by ${absoluteDays} ${label}`;
  }

  return `${days} ${label}`;
}

function getColumnValue(row, columnName) {
  const matchingKey = Object.keys(row).find(
    (key) => normalizeColumnName(key) === normalizeColumnName(columnName)
  );

  return matchingKey ? row[matchingKey] : "";
}

function normalizeColumnName(columnName) {
  return String(columnName).trim().toLowerCase();
}

function normalizeDate(value) {
  if (!value) {
    return "";
  }

  if (value instanceof Date) {
    return formatDate(value);
  }

  const text = String(value).trim();
  if (!text) {
    return "";
  }

  const isoMatch = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoMatch) {
    return `${isoMatch[1]}-${pad(isoMatch[2])}-${pad(isoMatch[3])}`;
  }

  const slashMatch = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (slashMatch) {
    // Google Sheets often exports dates based on locale.
    // For ambiguous dates, this project assumes day/month/year because the user's sheet uses that display style.
    const first = Number(slashMatch[1]);
    const second = Number(slashMatch[2]);
    const year = slashMatch[3];
    const day = first;
    const month = second;
    return `${year}-${pad(month)}-${pad(day)}`;
  }

  const directDate = new Date(text);
  if (!Number.isNaN(directDate.getTime())) {
    return formatDate(directDate);
  }

  return "";
}

function pickOutputFields(customer) {
  return OUTPUT_FIELDS.reduce((output, field) => {
    output[field] = customer[field];
    return output;
  }, {});
}

function cleanText(value) {
  return value ? String(value).trim() : "";
}

function formatDate(date) {
  return date.toISOString().slice(0, 10);
}

function pad(value) {
  return String(value).padStart(2, "0");
}

function createError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}
