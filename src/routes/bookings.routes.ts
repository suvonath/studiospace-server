import { Router, type Request, type Response } from "express";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { getDb } from "../lib/mongodb.js";
import { requireAuth } from "../lib/middleware.js";

const router = Router();

const TIME_RE = /^(([01]\d|2[0-3]):[0-5]\d|24:00)$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const bookingSchema = z
  .object({
    studioId: z.string().trim().min(1, "Studio is required"),
    date: z
      .string()
      .trim()
      .regex(DATE_RE, "Date must be formatted as YYYY-MM-DD"),
    startTime: z
      .string()
      .trim()
      .regex(TIME_RE, "Start time must be formatted as HH:MM"),
    endTime: z
      .string()
      .trim()
      .regex(TIME_RE, "End time must be formatted as HH:MM"),
    note: z.string().trim().max(500).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.startTime >= value.endTime) {
      ctx.addIssue({
        code: "custom",
        path: ["endTime"],
        message: "End time must be later than the start time",
      });
    }
  });

const statusSchema = z.object({
  status: z.enum(["Confirmed", "Cancelled"], {
    message: "Status must be Confirmed or Cancelled",
  }),
});

function firstIssue(error: z.ZodError): { message: string; field?: string } {
  const issue = error.issues[0];
  return {
    message: issue?.message ?? "Please check the highlighted fields",
    field: typeof issue?.path[0] === "string" ? issue.path[0] : undefined,
  };
}

function toHours(start: string, end: string): number {
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  return (eh * 60 + em - (sh * 60 + sm)) / 60;
}

/**
 * Challenge 2 — prevent double booking.
 *
 * Blocks any overlap against bookings that still hold the slot, i.e. status
 * Pending or Confirmed. Times are zero-padded 24h strings ("HH:MM"), so a
 * lexicographic comparison is a chronological one.
 */
async function findConflictingBooking(
  studioId: string,
  date: string,
  startTime: string,
  endTime: string,
  excludeId?: string,
) {
  const db = await getDb();
  const filter: Record<string, unknown> = {
    studioId,
    date,
    status: { $in: ["Pending", "Confirmed"] },
    startTime: { $lt: endTime },
    endTime: { $gt: startTime },
  };

  if (excludeId) filter._id = { $ne: new ObjectId(excludeId) };

  return db.collection("bookings").findOne(filter);
}

// POST /api/bookings — protected (Challenge 1) + overlap check (Challenge 2)
router.post("/", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user!;

    const parsed = bookingSchema.safeParse(req.body);
    if (!parsed.success) {
      const { message, field } = firstIssue(parsed.error);
      res.status(400).json({ success: false, message, field });
      return;
    }

    const { studioId, date, startTime, endTime, note } = parsed.data;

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
        message: "You cannot book your own studio",
      });
      return;
    }

    if (date < new Date().toISOString().slice(0, 10)) {
      res.status(400).json({
        success: false,
        message: "Bookings cannot be made for a past date",
        field: "date",
      });
      return;
    }

    const conflict = await findConflictingBooking(
      studioId,
      date,
      startTime,
      endTime,
    );

    if (conflict) {
      res.status(409).json({
        success: false,
        message: `This studio is already booked from ${conflict.startTime} to ${conflict.endTime} on ${date}. Please pick another slot.`,
        field: "startTime",
        conflict: {
          startTime: conflict.startTime,
          endTime: conflict.endTime,
          status: conflict.status,
        },
      });
      return;
    }

    const hourlyRate =
      typeof studio.hourlyRate === "number" ? studio.hourlyRate : 0;
    const totalAmount = Math.round(hourlyRate * toHours(startTime, endTime));

    const booking = {
      studioId,
      studioTitle: studio.title,
      studioImage: studio.imageUrl,
      studioLocation: studio.location,
      hourlyRate,
      date,
      startTime,
      endTime,
      totalAmount,
      note: note ?? "",
      status: "Pending" as const,
      renterName: user.name || user.email,
      renterEmail: user.email,
      ownerId: typeof studio.ownerId === "string" ? studio.ownerId : "",
      ownerEmail: studio.ownerEmail,
      createdAt: new Date().toISOString(),
    };

    const result = await db.collection("bookings").insertOne(booking);

    res.status(201).json({
      success: true,
      message: "Booking requested — waiting for owner confirmation",
      data: { ...booking, _id: result.insertedId },
    });
  } catch (error) {
    console.error("Error creating booking:", error);
    res.status(500).json({ success: false, message: "Failed to create booking" });
  }
});

// GET /api/bookings/mine — bookings I placed
router.get("/mine", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user!;
    const db = await getDb();

    const bookings = await db
      .collection("bookings")
      .find({ renterEmail: user.email })
      .sort({ date: -1, startTime: -1 })
      .toArray();

    res.status(200).json({ success: true, data: bookings });
  } catch (error) {
    console.error("Error fetching my bookings:", error);
    res.status(500).json({ success: false, message: "Failed to fetch your bookings" });
  }
});

// GET /api/bookings/listings — bookings placed on my studios
router.get("/listings", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user!;
    const db = await getDb();

    const bookings = await db
      .collection("bookings")
      .find({ ownerEmail: user.email })
      .sort({ date: -1, startTime: -1 })
      .toArray();

    res.status(200).json({ success: true, data: bookings });
  } catch (error) {
    console.error("Error fetching listing bookings:", error);
    res
      .status(500)
      .json({ success: false, message: "Failed to fetch bookings" });
  }
});

// PATCH /api/bookings/:id — owner confirms/cancels, renter cancels
router.patch("/:id", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user!;
    const id = String(req.params.id);

    if (!ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: "Invalid booking ID" });
      return;
    }

    const parsed = statusSchema.safeParse(req.body);
    if (!parsed.success) {
      const { message, field } = firstIssue(parsed.error);
      res.status(400).json({ success: false, message, field });
      return;
    }

    const db = await getDb();
    const collection = db.collection("bookings");
    const booking = await collection.findOne({ _id: new ObjectId(id) });

    if (!booking) {
      res.status(404).json({ success: false, message: "Booking not found" });
      return;
    }

    const isRenter = booking.renterEmail === user.email;
    const isOwner = booking.ownerEmail === user.email;

    if (!isRenter && !isOwner) {
      res.status(403).json({
        success: false,
        message: "You are not part of this booking",
      });
      return;
    }

    const { status } = parsed.data;

    // Only the studio owner may confirm; either party may cancel.
    if (status === "Confirmed" && !isOwner) {
      res.status(403).json({
        success: false,
        message: "Only the studio owner can confirm a booking",
      });
      return;
    }

    if (booking.status === "Cancelled") {
      res.status(400).json({
        success: false,
        message: "This booking has already been cancelled",
      });
      return;
    }

    await collection.updateOne(
      { _id: new ObjectId(id) },
      { $set: { status, updatedAt: new Date().toISOString() } },
    );

    res.status(200).json({
      success: true,
      message:
        status === "Confirmed" ? "Booking confirmed" : "Booking cancelled",
      data: { ...booking, status },
    });
  } catch (error) {
    console.error("Error updating booking:", error);
    res.status(500).json({ success: false, message: "Failed to update booking" });
  }
});

// DELETE /api/bookings/:id — renter or owner may remove it
router.delete("/:id", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user!;
    const id = String(req.params.id);

    if (!ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: "Invalid booking ID" });
      return;
    }

    const db = await getDb();
    const collection = db.collection("bookings");
    const booking = await collection.findOne({ _id: new ObjectId(id) });

    if (!booking) {
      res.status(404).json({ success: false, message: "Booking not found" });
      return;
    }

    const isRenter = booking.renterEmail === user.email;
    const isOwner = booking.ownerEmail === user.email;

    if (!isRenter && !isOwner) {
      res.status(403).json({
        success: false,
        message: "You are not part of this booking",
      });
      return;
    }

    await collection.deleteOne({ _id: new ObjectId(id) });

    res.status(200).json({
      success: true,
      message: "Booking removed",
    });
  } catch (error) {
    console.error("Error deleting booking:", error);
    res.status(500).json({ success: false, message: "Failed to delete booking" });
  }
});

export default router;
