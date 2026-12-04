import { Router, type Request, type Response } from "express";
import { ObjectId } from "mongodb";
import { getDb } from "../lib/mongodb.js";
import { requireAuth } from "../lib/middleware.js";

const router = Router();

// GET /api/wishlist — studios saved by the signed-in user
router.get("/", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user!;
    const db = await getDb();

    const entries = await db
      .collection("wishlist")
      .find({ userId: user.id })
      .sort({ createdAt: -1 })
      .toArray();

    const ids = entries
      .map((entry) => String(entry.studioId))
      .filter((id) => ObjectId.isValid(id))
      .map((id) => new ObjectId(id));

    const studios =
      ids.length > 0
        ? await db
            .collection("studios")
            .find({ _id: { $in: ids } })
            .toArray()
        : [];

    res.status(200).json({
      success: true,
      data: studios,
      studioIds: entries.map((entry) => String(entry.studioId)),
    });
  } catch (error) {
    console.error("Error fetching wishlist:", error);
    res.status(500).json({ success: false, message: "Failed to fetch wishlist" });
  }
});

// POST /api/wishlist/:studioId — toggle a studio in/out of the wishlist
router.post("/:studioId", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user!;
    const studioId = String(req.params.studioId);

    if (!ObjectId.isValid(studioId)) {
      res.status(400).json({ success: false, message: "Invalid studio ID" });
      return;
    }

    const db = await getDb();

    const studio = await db
      .collection("studios")
      .findOne({ _id: new ObjectId(studioId) });

    if (!studio) {
      res.status(404).json({ success: false, message: "Studio not found" });
      return;
    }

    const wishlist = db.collection("wishlist");
    const existing = await wishlist.findOne({ userId: user.id, studioId });

    if (existing) {
      await wishlist.deleteOne({ _id: existing._id });
      res.status(200).json({
        success: true,
        active: false,
        message: "Removed from wishlist",
      });
      return;
    }

    await wishlist.insertOne({
      userId: user.id,
      studioId,
      createdAt: new Date().toISOString(),
    });

    res.status(201).json({
      success: true,
      active: true,
      message: "Added to wishlist",
    });
  } catch (error) {
    console.error("Error updating wishlist:", error);
    res.status(500).json({ success: false, message: "Failed to update wishlist" });
  }
});

export default router;
