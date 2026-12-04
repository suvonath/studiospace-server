import "./lib/env.js";
import app from "./app.js";

const PORT = process.env.PORT || 5000;

// Vercel detects the Express app via the default export and runs it as a
// single serverless function — calling listen() there would be wrong.
if (process.env.VERCEL !== "1") {
  app.listen(PORT, () => {
    console.log(`StudioSpace server running on port ${PORT}`);
  });
}

export default app;
