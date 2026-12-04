import dotenv from "dotenv";

// Load .env as early as possible.
// Import this module FIRST in every entry file so `process.env` is populated
// before any other module reads it during module evaluation.
dotenv.config();
