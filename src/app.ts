
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { getDb } from "./lib/mongodb.js";

const app = express();

app.use(helmet());

app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:3000",
    credentials: true,
  })
);

app.use(express.json());

app.get("/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "StudioSpace API is running!",
  });
});
app.get("/health/db", async (_req, res) => {
  try {
    const db = await getDb();

    await db.command({ ping: 1 });

    res.status(200).json({
      success: true,
      message: "MongoDB connected successfully!",
      database: db.databaseName,
    });
  } catch (error) {
    console.error("MongoDB connection failed:", error);

    res.status(500).json({
      success: false,
      message: "Database connection failed",
    });
  }
});

export default app;
