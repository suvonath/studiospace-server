import { Router, Request, Response } from "express";
import { ObjectId } from "mongodb";
import { getDb } from "../lib/mongodb.js";

const router = Router();

// GET /api/studios?category=...&search=...&limit=6
router.get("/", async (req: Request, res: Response) => {
  try {
    const db = await getDb();
    const studiosCollection = db.collection("studios");

    const { category, search, limit } = req.query;
    const filter: Record<string, unknown> = {};

    if (category && typeof category === "string" && category !== "All") {
      filter.category = category;
    }

    if (search && typeof search === "string" && search.trim() !== "") {
      const regex = new RegExp(search.trim(), "i");
      filter.$or = [{ title: regex }, { location: regex }, { category: regex }];
    }

    const parsedLimit = limit ? Math.min(parseInt(String(limit), 10) || 0, 50) : 0;

    let cursor = studiosCollection.find(filter).sort({ rating: -1, createdAt: -1 });
    if (parsedLimit > 0) {
      cursor = cursor.limit(parsedLimit);
    }

    const studios = await cursor.toArray();
    res.status(200).json({ success: true, data: studios });
  } catch (error) {
    console.error("Error fetching studios:", error);
    res.status(500).json({ success: false, message: "Failed to fetch studios" });
  }
});

// GET /api/studios/:id
router.get("/:id", async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    if (!ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: "Invalid studio ID" });
      return;
    }

    const db = await getDb();
    const studio = await db.collection("studios").findOne({ _id: new ObjectId(id) });

    if (!studio) {
      res.status(404).json({ success: false, message: "Studio not found" });
      return;
    }

    res.status(200).json({ success: true, data: studio });
  } catch (error) {
    console.error("Error fetching studio details:", error);
    res.status(500).json({ success: false, message: "Failed to fetch studio details" });
  }
});

export default router;