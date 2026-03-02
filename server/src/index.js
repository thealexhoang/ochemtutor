import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import express from "express";
import cors from "cors";
import { chatRouter } from "./routes/chat.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Load .env from project root (ochemtutor/.env). override: true so .env wins over
// any OPENAI_API_KEY etc. set in the shell (e.g. from a failed PowerShell export).
dotenv.config({ path: path.resolve(__dirname, "../../.env"), override: true });

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({ origin: "http://localhost:5173" }));
app.use(express.json({ limit: "10mb" }));

app.use("/api", chatRouter);

app.get("/health", (req, res) => {
  res.json({ status: "ok", message: "Organic Chemistry Tutor API" });
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
