# StudioSpace API

**Live API:** https://studiospace-server.vercel.app

REST API powering [StudioSpace](https://studiospace-client.vercel.app), a peer-to-peer marketplace for creative workspaces. Express 5 + MongoDB, with BetterAuth for accounts and a signed JWT in an HTTPOnly cookie for authorisation.

## Highlights

- **Full CRUD** — studios, bookings, reviews and wishlist, all validated with Zod before anything touches the database.
- **Challenge 1 — HTTPOnly JWT** — `requireAuth` guards every mutation. A missing, expired or tampered token returns `401` JSON; no redirects, no silent failures.
- **Challenge 2 — double-booking prevention** — `POST /api/bookings` rejects any slot that overlaps an existing `Pending` or `Confirmed` booking for the same studio and date, answering `409` with the conflicting range.
- **Auth built on BetterAuth** — email/password plus Google OAuth, MongoDB adapter, with a custom `/api/auth/*` layer that issues the JWT cookie the rest of the API expects.
- **Seedable demo data** — `npm run seed` inserts 10 studios across 5 categories with real photography.
- **Deployed on Vercel** — the Express app is exported from `src/app.ts` and picked up by Vercel's zero-config Express detection, so there is no `api/` folder and no `vercel.json`.

## Tech stack

Express 5 · TypeScript (ESM) · MongoDB driver · BetterAuth + `@better-auth/mongo-adapter` · `jose` (HS256 JWT) · Zod · Helmet · CORS · tsx

## Endpoints

| Method | Path | Auth | Purpose |
| ------ | ---- | ---- | ------- |
| `GET` | `/health` | – | Liveness probe |
| `GET` | `/health/db` | – | Database connectivity probe |
| `POST` | `/api/auth/register` | – | Create an account, returns JWT cookie |
| `POST` | `/api/auth/login` | – | Sign in, returns JWT cookie |
| `POST` | `/api/auth/logout` | – | Sign out and clear the cookie |
| `GET` | `/api/auth/me` | – | Current user (`{ user: null }` when anonymous) |
| `GET` | `/api/studios` | – | List studios (`?category=`, `?search=`, `?limit=`) |
| `GET` | `/api/studios/mine` | ✔ | Studios owned by the caller |
| `GET` | `/api/studios/:id` | – | Single studio |
| `POST` | `/api/studios` | ✔ | Create a listing |
| `PUT` | `/api/studios/:id` | ✔ | Update own listing |
| `DELETE` | `/api/studios/:id` | ✔ | Delete own listing (+ cascade) |
| `POST` | `/api/bookings` | ✔ | Request a slot — overlap returns `409` |
| `GET` | `/api/bookings/mine` | ✔ | Bookings the caller placed |
| `GET` | `/api/bookings/listings` | ✔ | Bookings placed on the caller's studios |
| `PATCH` | `/api/bookings/:id` | ✔ | Confirm (owner only) or cancel |
| `DELETE` | `/api/bookings/:id` | ✔ | Remove a booking |
| `GET` | `/api/reviews/:studioId` | – | Reviews for a studio |
| `POST` | `/api/reviews` | ✔ | Post a review, re-aggregates the rating |
| `DELETE` | `/api/reviews/:id` | ✔ | Delete own review |
| `GET` | `/api/wishlist` | ✔ | Saved studios |
| `POST` | `/api/wishlist/:studioId` | ✔ | Toggle a studio in the wishlist |

## Local setup

```bash
cp .env.example .env    # then fill in the values
npm install
npm run seed            # optional: 10 demo studios
npm run dev             # http://localhost:5000
```

### Environment variables

See [.env.example](.env.example).

| Key | Purpose |
| --- | --- |
| `MONGODB_URI` | MongoDB connection string |
| `DATABASE_NAME` | Database name (defaults to `studiospace`) |
| `CLIENT_URL` | Frontend origin for CORS and BetterAuth trusted origins |
| `BETTER_AUTH_SECRET` | BetterAuth signing secret |
| `BETTER_AUTH_URL` | **Frontend** origin, so Google's `redirect_uri` and the session cookie land on the client |
| `JWT_SECRET` | Secret for the HTTPOnly auth cookie |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google OAuth credentials |
| `PORT` | Local port (defaults to `5000`) |

## Scripts

```bash
npm run dev        # tsx watch
npm run build      # tsc
npm run typecheck  # tsc --noEmit
npm run seed       # insert demo studios
npm run start      # run the compiled build
```

## Test accounts

| Account | Email | Password |
| ------- | ----- | -------- |
| Studio host | `alice@example.com` | `Password1` |
| Renter | `bob@example.com` | `Password1` |
