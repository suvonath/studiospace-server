import "./lib/env.js";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { toNodeHandler } from "better-auth/node";
import { auth } from "./lib/auth.js";
import { getDb } from "./lib/mongodb.js";
import authRoutes from "./routes/auth.routes.js";
import studiosRouter from "./routes/studios.routes.js";
import bookingsRouter from "./routes/bookings.routes.js";
import reviewsRouter from "./routes/reviews.routes.js";
import wishlistRouter from "./routes/wishlist.routes.js";

const app = express();

// Origins allowed to call this API directly with credentials.
// The Next.js client normally reaches us through its own /api rewrite, which
// is same-origin, so this list is a safety net rather than a hard dependency.
const allowedOrigins = [
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  process.env.CLIENT_URL || "",
  process.env.BETTER_AUTH_URL || "",
].filter(Boolean);

// Security & JSON parsing middleware
app.use(helmet());
app.use(
  cors({
    origin: (origin, callback) => {
      // Non-browser clients (no Origin header) are allowed through.
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
    credentials: true,
  }),
);
app.use(express.json({ limit: "1mb" }));

// Basic Health Check
app.get("/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "StudioSpace API is running",
  });
});

// Database Health Check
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

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------
// Custom routes are mounted FIRST so /register, /login, /logout and /me win
// over BetterAuth's handler. Anything they don't claim falls through to it
// (/sign-in/social, /callback/google, /get-session, /sign-out, ...).
app.use("/api/auth", authRoutes);
app.use("/api/auth", toNodeHandler(auth));

// ---------------------------------------------------------------------------
// Domain routes
// ---------------------------------------------------------------------------
app.use("/api/studios", studiosRouter);
app.use("/api/bookings", bookingsRouter);
app.use("/api/reviews", reviewsRouter);
app.use("/api/wishlist", wishlistRouter);

// Unknown API endpoint -> JSON 404 (never an HTML page).
app.use("/api", (_req, res) => {
  res.status(404).json({ success: false, message: "Endpoint not found" });
});

export default app;
