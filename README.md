# USMA Rank Management System

A Roblox military roleplay rank-management dashboard and API.

## Stack
- Next.js App Router (deployable to Vercel)
- Neon Postgres for persistent player/rank data
- Server-side admin password session
- Roblox HttpService can read public rank data from `/api/rank?userId=<ROBLOX_USER_ID>`

## Setup

1. Import this repository into Vercel.
2. Create a Neon Postgres database and copy its connection string.
3. In the Vercel project settings, add these environment variables:
   - `DATABASE_URL`: Neon connection string
   - `ADMIN_PASSWORD`: a strong, unique dashboard password
   - `SESSION_SECRET`: a long random secret (at least 32 characters)
4. Run the SQL in `database/schema.sql` in the Neon SQL Editor.
5. Deploy the project. Open `/login` and sign in with `ADMIN_PASSWORD`.

## API

- `GET /api/rank?userId=123` — public rank lookup for Roblox game scripts.
- `GET /api/admin/players` — admin-only player list.
- `POST /api/admin/players` — admin-only rank assignment. JSON body: `{"username":"RobloxUsername","rankCode":"PVT"}`.
- `POST /api/auth/login` — dashboard login. JSON body: `{"password":"..." }`.
- `POST /api/auth/logout` — end admin session.
- `GET /api/auth/me` — check admin session.

## Security notes
- Use Roblox UserId as the permanent player identifier; usernames can change.
- The public rank endpoint is read-only.
- Never put `ADMIN_PASSWORD`, `SESSION_SECRET`, or the database URL in a Roblox LocalScript or client-side code.
- Enable HTTP Requests in Roblox Studio for server-side HttpService requests.
- The project intentionally does not include a default admin password.
