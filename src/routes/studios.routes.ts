import { Router, type Request, type Response } from "express";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { getDb } from "../lib/mongodb.js";
import { requireAuth } from "../lib/middleware.js";

const router = Router();

const CATEGORIES = [
  "Photo Studio",
  "Film Stage",
  "Podcast Lounge",
  "Music Suite",
  "Workshop",
] as const;

const studioSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Title must be at least 3 characters")
    .max(80, "Title must be 80 characters or fewer"),
  category: z.enum(CATEGORIES, {
    message: "Pick one of the listed categories",
  }),
  hourlyRate: z
    .number({ message: "Hourly rate is required" })
    .positive("Hourly rate must be greater than 0")
    .max(100000, "Hourly rate looks unrealistic"),
  securityDeposit: z.number().min(0).max(1000000).optional(),
  maxCapacity: z
    .number({ message: "Maximum capacity is required" })
    .int("Capacity must be a whole number")
    .min(1, "Capacity must be at least 1")
    .max(1000, "Capacity must be 1000 or fewer"),
  location: z
    .string()
    .trim()
    .min(3, "Location must be at least 3 characters")
    .max(120, "Location must be 120 characters or fewer"),
  imageUrl: z
    .string()
    .trim()
    .min(1, "A studio image is required")
    .url("Image must be a valid URL"),
  gallery: z.array(z.string().trim().url()).max(8).optional(),
  amenities: z
    .array(z.string().trim().min(1).max(60))
    .min(1, "Add at least one amenity")
    .max(20, "You can list up to 20 amenities"),
  overview: z
    .string()
    .trim()
    .min(20, "Overview must be at least 20 characters")
    .max(2000, "Overview must be 2000 characters or fewer"),
});

function firstIssue(error: z.ZodError): { message: string; field?: string } {
  const issue = error.issues[0];
  return {
    message: issue?.message ?? "Please check the highlighted fields",
    field: typeof issue?.path[0] === "string" ? issue.path[0] : undefined,
  };
}

function isValidId(id: string): boolean {
  return ObjectId.isValid(id);
}

/** A studio belongs to the user who created it. */
function isOwner(studio: Record<string, unknown>, userId: string, email: string): boolean {
  const ownerId = typeof studio.ownerId === "string" ? studio.ownerId : "";
  const ownerEmail = typeof studio.ownerEmail === "string" ? studio.ownerEmail : "";
  return ownerId === userId || ownerEmail.toLowerCase() === email.toLowerCase();
}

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
      const regex = new RegExp(
        search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        "i",
      );
      filter.$or = [{ title: regex }, { location: regex }, { category: regex }];
    }

    const parsedLimit = limit
      ? Math.min(parseInt(String(limit), 10) || 0, 50)
      : 0;

    let cursor = studiosCollection
      .find(filter)
      .sort({ rating: -1, createdAt: -1 });

    if (parsedLimit > 0) cursor = cursor.limit(parsedLimit);

    const studios = await cursor.toArray();

    res.status(200).json({ success: true, data: studios });
  } catch (error) {
    console.error("Error fetching studios:", error);
    res.status(500).json({ success: false, message: "Failed to fetch studios" });
  }
});

// GET /api/studios/mine — must be registered before /:id
router.get("/mine", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user!;
    const db = await getDb();

    const studios = await db
      .collection("studios")
      .find({ ownerEmail: user.email })
      .sort({ createdAt: -1 })
      .toArray();

    res.status(200).json({ success: true, data: studios });
  } catch (error) {
    console.error("Error fetching my listings:", error);
    res.status(500).json({ success: false, message: "Failed to fetch your listings" });
  }
});

// GET /api/studios/:id
router.get("/:id", async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    if (!isValidId(id)) {
      res.status(400).json({ success: false, message: "Invalid studio ID" });
      return;
    }

    const db = await getDb();
    const studio = await db
      .collection("studios")
      .findOne({ _id: new ObjectId(id) });

    if (!studio) {
      res.status(404).json({ success: false, message: "Studio not found" });
      return;
    }

    res.status(200).json({ success: true, data: studio });
  } catch (error) {
    console.error("Error fetching studio details:", error);
    res
      .status(500)
      .json({ success: false, message: "Failed to fetch studio details" });
  }
});

// POST /api/studios — protected (Challenge 1)
router.post("/", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user!;

    const parsed = studioSchema.safeParse(req.body);
    if (!parsed.success) {
      const { message, field } = firstIssue(parsed.error);
      res.status(400).json({ success: false, message, field });
      return;
    }

    const db = await getDb();
    const studio = {
      ...parsed.data,
      gallery: parsed.data.gallery ?? [],
      rating: 0,
      reviewCount: 0,
      ownerId: user.id,
      ownerName: user.name || user.email,
      ownerEmail: user.email,
      createdAt: new Date().toISOString(),
    };

    const result = await db.collection("studios").insertOne(studio);

    res.status(201).json({
      success: true,
      message: "Studio listed successfully",
      data: { ...studio, _id: result.insertedId },
    });
  } catch (error) {
    console.error("Error creating studio:", error);
    res.status(500).json({ success: false, message: "Failed to create studio" });
  }
});

// PUT /api/studios/:id — owner only, protected
router.put("/:id", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user!;
    const id = String(req.params.id);

    if (!isValidId(id)) {
      res.status(400).json({ success: false, message: "Invalid studio ID" });
      return;
    }

    const parsed = studioSchema.safeParse(req.body);
    if (!parsed.success) {
      const { message, field } = firstIssue(parsed.error);
      res.status(400).json({ success: false, message, field });
      return;
    }

    const db = await getDb();
    const collection = db.collection("studios");
    const studio = await collection.findOne({ _id: new ObjectId(id) });

    if (!studio) {
      res.status(404).json({ success: false, message: "Studio not found" });
      return;
    }

    if (!isOwner(studio as Record<string, unknown>, user.id, user.email)) {
      res.status(403).json({
        success: false,
        message: "You can only edit your own listings",
      });
      return;
    }

    const update = {
      ...parsed.data,
      gallery: parsed.data.gallery ?? [],
      // Rating is derived from reviews — never accepted from the client.
      rating: typeof studio.rating === "number" ? studio.rating : 0,
      reviewCount:
        typeof studio.reviewCount === "number" ? studio.reviewCount : 0,
      ownerId:
        typeof studio.ownerId === "string" ? studio.ownerId : user.id,
      ownerName:
        typeof studio.ownerName === "string" ? studio.ownerName : user.name,
      ownerEmail:
        typeof studio.ownerEmail === "string"
          ? studio.ownerEmail
          : user.email,
      createdAt:
        typeof studio.createdAt === "string"
          ? studio.createdAt
          : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await collection.updateOne({ _id: new ObjectId(id) }, { $set: update });

    res.status(200).json({
      success: true,
      message: "Studio updated successfully",
      data: { ...studio, ...update, _id: studio._id },
    });
  } catch (error) {
    console.error("Error updating studio:", error);
    res.status(500).json({ success: false, message: "Failed to update studio" });
  }
});

// DELETE /api/studios/:id — owner only, protected
router.delete("/:id", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user!;
    const id = String(req.params.id);

    if (!isValidId(id)) {
      res.status(400).json({ success: false, message: "Invalid studio ID" });
      return;
    }

    const db = await getDb();
    const collection = db.collection("studios");
    const studio = await collection.findOne({ _id: new ObjectId(id) });

    if (!studio) {
      res.status(404).json({ success: false, message: "Studio not found" });
      return;
    }

    if (!isOwner(studio as Record<string, unknown>, user.id, user.email)) {
      res.status(403).json({
        success: false,
        message: "You can only delete your own listings",
      });
      return;
    }

    const objectId = new ObjectId(id);
    await collection.deleteOne({ _id: objectId });

    // Clean up everything that references this studio.
    await db.collection("reviews").deleteMany({ studioId: id });
    await db.collection("bookings").deleteMany({ studioId: id });
    await db.collection("wishlist").deleteMany({ studioId: id });

    res.status(200).json({
      success: true,
      message: "Studio deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting studio:", error);
    res.status(500).json({ success: false, message: "Failed to delete studio" });
  }
});

export default router;
