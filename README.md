# Monthly Subscription Follow-up System

This project is a beginner-friendly Vue.js + Node.js app for generating customer follow-up lists from a shared Google Sheet, direct Excel/CSV link, or uploaded Excel/CSV file.

## Folder Structure

```text
Auto sub remind system/
  backend/
    package.json
    src/
      server.js
      services/
        followupService.js
  frontend/
    package.json
    index.html
    src/
      App.vue
      main.js
      styles.css
  sample-data/
    subscriptions-sample.csv
  package.json
  README.md
```

## Features

- Paste a Google Sheets, Excel, or CSV link
- Upload `.xlsx` or `.csv` files
- Select a follow-up date
- Generate a filtered follow-up customer list
- Search by Facebook name or type
- Export the visible result as a text file
- Handles invalid links, missing columns, empty sheets, empty results, unsupported files, and wrong date format

## Required Columns

The first row must contain these exact column names:

```text
facebook name
date
due date
duration
type
```

## Filtering Logic

The backend shows a customer when:

1. The selected follow-up date equals the `due date` column.

Example: if `due date` is `2026-06-30`, the customer appears when the selected follow-up date is `2026-06-30`.

For slash dates like `01/04/2025`, the app reads them as day/month/year, so that means April 1, 2025.

## Installation

Install dependencies from the project root:

```bash
npm run install:all
```

Or install each app separately:

```bash
npm install --prefix backend
npm install --prefix frontend
```

## Run the App

Start backend and frontend together:

```bash
npm run dev
```

Or run them in separate terminals:

```bash
npm run dev:backend
npm run dev:frontend
```

Open the frontend at:

```text
http://localhost:5173
```

The backend API runs at:

```text
http://localhost:3001
```

## API

Endpoint:

```text
POST /api/followups
```

JSON request body for link-based sheets:

```json
{
  "sheetLink": "https://docs.google.com/spreadsheets/d/...",
  "selectedDate": "2026-06-27"
}
```

Successful response:

```json
{
  "success": true,
  "count": 1,
  "customers": [
    {
      "facebookName": "Acme FB",
      "date": "2026-05-30",
      "dueDate": "2026-06-30",
      "duration": "1 month",
      "type": "Premium",
      "dueIn": "31 Days"
    }
  ]
}
```

The frontend sends `FormData` so the same endpoint can also receive an uploaded `.xlsx` or `.csv` file named `sheetFile`.

## Sample Data

Use this file for testing:

```text
sample-data/subscriptions-sample.csv
```

Test dates from the sample:

- `2026-06-30` finds Acme FB and Delta Wellness
- `2026-06-27` finds Bright Foods Page
- `2026-06-01` finds Chao Tech
- `2026-06-15` finds Emerald Retail
- `2025-04-01` finds April Renewal

You can open the CSV in Excel or Google Sheets and save it as `.xlsx` if you want to test Excel upload.
