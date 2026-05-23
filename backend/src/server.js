import express from "express";
import cors from "cors";
import multer from "multer";
import { getFollowups } from "./services/followupService.js";

const app = express();
const PORT = process.env.PORT || 3001;
const HOST = process.env.HOST || "127.0.0.1";

// Allow the Vue app to call this API during local development.
app.use(cors());
app.use(express.json({ limit: "1mb" }));

// Keep uploaded files in memory so this starter project does not need storage.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }
});

app.get("/api/health", (req, res) => {
  res.json({ success: true, message: "Backend is running" });
});

app.post("/api/followups", upload.single("sheetFile"), async (req, res) => {
  try {
    const selectedDate = req.body.selectedDate;
    const sheetLink = req.body.sheetLink;

    const result = await getFollowups({
      sheetLink,
      selectedDate,
      uploadedFile: req.file
    });

    res.json(result);
  } catch (error) {
    res.status(error.statusCode || 400).json({
      success: false,
      message: error.message || "Could not generate follow-up list."
    });
  }
});

app.listen(PORT, HOST, () => {
  console.log(`Subscription follow-up API is running on http://${HOST}:${PORT}`);
});
