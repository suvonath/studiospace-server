import "./lib/env.js";
import { getDb } from "./lib/mongodb.js";

type SeedStudio = {
  title: string;
  category:
    | "Photo Studio"
    | "Film Stage"
    | "Podcast Lounge"
    | "Music Suite"
    | "Workshop";
  hourlyRate: number;
  securityDeposit: number;
  maxCapacity: number;
  location: string;
  imageUrl: string;
  gallery: string[];
  amenities: string[];
  overview: string;
  ownerName: string;
  ownerEmail: string;
};

const img = (id: string) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1400&q=80`;

const studios: SeedStudio[] = [
  {
    title: "Sunlit Photo Loft",
    category: "Photo Studio",
    hourlyRate: 45,
    securityDeposit: 200,
    maxCapacity: 12,
    location: "Williamsburg, Brooklyn NY",
    imageUrl: img("photo-1598899134739-24c46f58b8c0"),
    gallery: [img("photo-1520523839897-bd0b52f945a0"), img("photo-1516035069371-29a1b244cc32")],
    amenities: ["Floor-to-ceiling windows", "Blackout curtains", "Wi-Fi", "Makeup station", "Clothing rack"],
    overview:
      "A bright 900 sq ft loft with 14 ft ceilings and south-facing windows. Swap between hard daylight and fully controlled blackout in seconds, with a dedicated hair-and-makeup corner just off set.",
    ownerName: "Alice Mercer",
    ownerEmail: "alice@example.com",
  },
  {
    title: "Golden Hour Cyclorama",
    category: "Photo Studio",
    hourlyRate: 60,
    securityDeposit: 300,
    maxCapacity: 18,
    location: "Gowanus, Brooklyn NY",
    imageUrl: img("photo-1516035069371-29a1b244cc32"),
    gallery: [img("photo-1493225457124-a3eb161ffa5f")],
    amenities: ["Infinity cove", "Profoto lighting kit", "Steamer", "Wi-Fi", "Client lounge"],
    overview:
      "A 16 ft painted infinity cova with a full Profoto kit, tethering station and a client lounge with a monitor. Built for e-commerce runs, campaign stills and product work.",
    ownerName: "Alice Mercer",
    ownerEmail: "alice@example.com",
  },
  {
    title: "The Reel Room",
    category: "Film Stage",
    hourlyRate: 85,
    securityDeposit: 500,
    maxCapacity: 25,
    location: "Long Island City, Queens NY",
    imageUrl: img("photo-1485846234645-a62644f84728"),
    gallery: [img("photo-1574717024653-61fd2cf4d44d")],
    amenities: ["Green screen", "Grid ceiling", "Dimmable house lights", "Loading dock", "Green room"],
    overview:
      "A 2,400 sq ft blackout stage with a 20 ft green screen, overhead grid and drive-in loading dock. Suited to short films, commercials and multi-camera interviews.",
    ownerName: "Marcus Vale",
    ownerEmail: "marcus@example.com",
  },
  {
    title: "Warehouse Sound Stage",
    category: "Film Stage",
    hourlyRate: 110,
    securityDeposit: 750,
    maxCapacity: 40,
    location: "Sunset Park, Brooklyn NY",
    imageUrl: img("photo-1574717024653-61fd2cf4d44d"),
    gallery: [img("photo-1485846234645-a62644f84728")],
    amenities: ["30 ft ceiling", "Drive-in access", "On-site parking", "Production office", "Catering kitchen"],
    overview:
      "A raw brick warehouse converted into a full production stage, with drive-in access for vehicles and sets, a separate production office and a catering kitchen for long shoot days.",
    ownerName: "Marcus Vale",
    ownerEmail: "marcus@example.com",
  },
  {
    title: "Dead Air Podcast Lounge",
    category: "Podcast Lounge",
    hourlyRate: 30,
    securityDeposit: 100,
    maxCapacity: 6,
    location: "East Village, Manhattan NY",
    imageUrl: img("photo-1478737270239-2f02b77fc618"),
    gallery: [img("photo-1598488035139-bdbb2231ce04")],
    amenities: ["4x Shure SM7B", "Acoustic treatment", "Rodecaster Pro II", "4K cameras", "Streaming PC"],
    overview:
      "A cosy four-seat booth treated to near-dead acoustics, pre-wired with SM7Bs, a Rodecaster Pro II and dual 4K cameras so you leave with video and audio ready to publish.",
    ownerName: "Priya Nair",
    ownerEmail: "priya@example.com",
  },
  {
    title: "The Green Room Studio",
    category: "Podcast Lounge",
    hourlyRate: 38,
    securityDeposit: 120,
    maxCapacity: 8,
    location: "Astoria, Queens NY",
    imageUrl: img("photo-1598488035139-bdbb2231ce04"),
    gallery: [img("photo-1478737270239-2f02b77fc618")],
    amenities: ["8-seat round table", "Velvet acoustic panels", "Overhead boom arms", "Fridge", "Coffee bar"],
    overview:
      "An eight-seat conversation set with a round table, overhead boom arms and a coffee bar. Ideal for panel shows, interview series and video podcasts.",
    ownerName: "Priya Nair",
    ownerEmail: "priya@example.com",
  },
  {
    title: "Analog Music Suite",
    category: "Music Suite",
    hourlyRate: 55,
    securityDeposit: 250,
    maxCapacity: 10,
    location: "Bushwick, Brooklyn NY",
    imageUrl: img("photo-1493225457124-a3eb161ffa5f"),
    gallery: [img("photo-1466428996289-fb355538da1b")],
    amenities: ["Neve console", "Live room", "Vocal booth", "Outboard gear", "Tuning service"],
    overview:
      "A tracking suite built around a vintage Neve console, with a wooden live room, a isolated vocal booth and a rack of analogue outboard. Engineer available on request.",
    ownerName: "Diego Ruiz",
    ownerEmail: "diego@example.com",
  },
  {
    title: "Booth 9 Vocal Rooms",
    category: "Music Suite",
    hourlyRate: 40,
    securityDeposit: 150,
    maxCapacity: 4,
    location: "Harlem, Manhattan NY",
    imageUrl: img("photo-1466428996289-fb355538da1b"),
    gallery: [img("photo-1493225457124-a3eb161ffa5f")],
    amenities: ["Neumann TLM 103", "Isolated control room", "Monitors", "MIDI keyboard", "Backline"],
    overview:
      "Two tightly isolated vocal booths sharing a control room, pre-tuned for singing, ADR and voiceover. Includes a Neumann TLM 103, nearfield monitors and a MIDI keyboard.",
    ownerName: "Diego Ruiz",
    ownerEmail: "diego@example.com",
  },
  {
    title: "Maker's Clay Workshop",
    category: "Workshop",
    hourlyRate: 35,
    securityDeposit: 100,
    maxCapacity: 16,
    location: "Ridgewood, Queens NY",
    imageUrl: img("photo-1452802447250-470a88ac82bc"),
    gallery: [img("photo-1504509546545-e000b4a62425")],
    amenities: ["8 pottery wheels", "Kiln access", "Washable floors", "Sink stations", "Natural light"],
    overview:
      "A hands-on ceramics studio with eight wheels, shared kiln access and washable floors. Perfect for workshops, team away-days and weekend classes.",
    ownerName: "Hana Suzuki",
    ownerEmail: "hana@example.com",
  },
  {
    title: "The Print & Paint Lab",
    category: "Workshop",
    hourlyRate: 28,
    securityDeposit: 80,
    maxCapacity: 20,
    location: "Chelsea, Manhattan NY",
    imageUrl: img("photo-1504509546545-e000b4a62425"),
    gallery: [img("photo-1452802447250-470a88ac82bc")],
    amenities: ["Large work tables", "Screen-printing station", "Drying racks", "Aprons provided", "Projector"],
    overview:
      "Open, brightly lit worktables with a screen-printing station, drying racks and a projector for teaching. A flexible room for illustration, printmaking and craft sessions.",
    ownerName: "Hana Suzuki",
    ownerEmail: "hana@example.com",
  },
];

async function seed() {
  const db = await getDb();
  const collection = db.collection("studios");

  const existing = await collection.countDocuments();
  if (existing > 0) {
    console.log(`Database already has ${existing} studios — skipping seed.`);
    return;
  }

  const now = Date.now();
  const docs = studios.map((studio, index) => ({
    ...studio,
    gallery: studio.gallery ?? [],
    rating: 0,
    reviewCount: 0,
    ownerId: `seed-owner-${studio.ownerEmail}`,
    createdAt: new Date(now - index * 86_400_000).toISOString(),
  }));

  const result = await collection.insertMany(docs);
  console.log(`Seeded ${result.insertedCount} studios.`);
}

seed()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(() => {
    process.exit(process.exitCode ?? 0);
  });
