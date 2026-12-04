import { Router, type Request, type Response } from "express";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { getDb } from "../lib/mongodb.js";
import { requireAuth } from "../lib/middleware.js";

const router = Router();

const reviewSchema = z.object({
  studioId: z.string().trim().min(1, "Studio is required"),
  rating: z
    .number({ message: "Please choose a rating" })
    .int("Rating must be a whole number")
    .min(1, "Rating must be at least 1")
    .max(5, "Rating can be at most 5"),
  comment: z
    .string()
    .trim()
    .min(10, "Review must be at least 10 characters")
    .max(1000, "Review must be 1000 characters or fewer"),
});

function firstIssue(error: z.ZodError): { message: string; field?: string } {
  const issue = error.issues[0];
  return {
    message: issue?.message ?? "Please check the highlighted fields",
    field: typeof issue?.path[0] === "string" ? issue.path[0] : undefined,
  };
}

/** Derive the studio's average rating and review count from its reviews. */
async function recomputeRating(db: Awaited<ReturnType<typeof getDb>>, studioId: string) {
  const [agg] = await db
    .collection("reviews")
    .aggregate([
      { $match: { studioId } },
      {
        $group: {
          _id: "$studioId",
          average: { $avg: "$rating" },
          count: { $sum: 1 },
        },
      },
    ])
    .toArray();

  const rating = agg ? Math.round((agg.average as number) * 10) / 10 : 0;
  const reviewCount = agg ? (agg.count as number) : 0;

  if (ObjectId.isValid(studioId)) {
    await db.collection("studios").updateOne(
      { _id: new ObjectId(studioId) },
      { $set: { rating, reviewCount } },
    );
  }

  return { rating, reviewCount };
}

// GET /api/reviews/:studioId — public
router.get("/:studioId", async (req: Request, res: Response) => {
  try {
    const studioId = String(req.params.studioId);
    if (!ObjectId.isValid(studioId)) {
      res.status(400).json({ success: false, message: "Invalid studio ID" });
      return;
    }

    const db = await getDb();
    const reviews = await db
      .collection("reviews")
      .find({ studioId })
      .sort({ createdAt: -1 })
      .toArray();

    res.status(200).json({ success: true, data: reviews });
  } catch (error) {
    console.error("Error fetching reviews:", error);
    res.status(500).json({ success: false, message: "Failed to fetch reviews" });
  }
});

// POST /api/reviews — protected (Challenge 1)
router.post("/", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user!;

    const parsed = reviewSchema.safeParse(req.body);
    if (!parsed.success) {
      const { message, field } = firstIssue(parsed.error);
      res.status(400).json({ success: false, message, field });
      return;
    }

    const { studioId, rating, comment } = parsed.data;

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

    if (studio.ownerEmail === user.email) {
      res.status(400).json({
        success: false,
        message: "You cannot review your own studio",
      });
      return;
    }

    const reviews = db.collection("reviews");

    // One review per user per studio — posting again replaces the old one.
    await reviews.deleteMany({ studioId, userId: user.id });

    const review = {
      studioId,
      userId: user.id,
      userName: user.name || user.email,
      userImage: user.image ?? "",
      rating,
      comment,
      createdAt: new Date().toISOString(),
    };

    const result = await reviews.insertOne(review);
    const totals = await recomputeRating(db, studioId);

    res.status(201).json({
      success: true,
      message: "Review posted",
      data: { ...review, _id: result.insertedId },
      totals,
    });
  } catch (error) {
    console.error("Error creating review:", error);
    res.status(500).json({ success: false, message: "Failed to post review" });
  }
});

// DELETE /api/reviews/:id — author only, protected
router.delete("/:id", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user!;
    const id = String(req.params.id);

    if (!ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: "Invalid review ID" });
      return;
    }

    const db = await getDb();
    const reviews = db.collection("reviews");
    const review = await reviews.findOne({ _id: new ObjectId(id) });

    if (!review) {
      res.status(404).json({ success: false, message: "Review not found" });
      return;
    }

    if (review.userId !== user.id) {
      res.status(403).json({
        success: false,
        message: "You can only delete your own review",
      });
      return;
    }

    await reviews.deleteOne({ _id: new ObjectId(id) });
    const totals = await recomputeRating(db, String(review.studioId));

    res.status(200).json({
      success: true,
      message: "Review deleted",
      totals,
    });
  } catch (error) {
    console.error("Error deleting review:", error);
    res.status(500).json({ success: false, message: "Failed to delete review" });
  }
});

export default router;
