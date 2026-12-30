# Gather

Gather is an event networking application for hosts and attendees. It provides event discovery, invitations, capacity management, waitlists, profiles and attendee directories.

## Stack

- Node.js, Express and JavaScript
- MySQL with `mysql2/promise`
- React, Vite and React Router
- JWT access tokens and opaque HTTP-only refresh cookies

## Install

```powershell
cd server
npm install
copy .env.example .env
cd ..\client
npm install
copy .env.example .env
```

Configure MySQL and JWT values in `server/.env`. Start:

```powershell
cd server
npm run dev
```

In another terminal:

```powershell
cd client
npm run dev
```

## Database migrations

Do not use an ORM to synchronize this database. Execute every file in `server/migrations/` manually and in numbered order. The migration list and dependencies are in [server/migrations/MIGRATIONS.md](server/migrations/MIGRATIONS.md). The application does not apply migrations automatically.

## Environment

Required server variables: `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `JWT_ACCESS_SECRET`, `PORT`, `NODE_ENV`, and `CLIENT_ORIGIN`. Required client variable: `VITE_API_URL`.

## API health

`GET http://localhost:5000/api/health`

## Frontend

```powershell
cd client
npm install
copy .env.example .env
npm run dev
```

Open `http://localhost:5173`. Set `VITE_API_URL` to `http://localhost:5000/api`.

## Vercel deployment

The repository includes a same-origin Vercel deployment configuration:

- React is built from `client/`.
- Express is served by `api/index.js`.
- `/api/*` is routed to Express.
- Other routes are rewritten to `client/dist/index.html`.

### 1. Push the repository to GitHub

Do not commit `.env` files or secrets.

### 2. Import the repository in Vercel

Use the repository root as the project root. Vercel will read `vercel.json`.

### 3. Add environment variables

Add these under Vercel Project Settings → Environment Variables:

```text
DB_HOST
DB_USER
DB_PASSWORD
DB_NAME
JWT_ACCESS_SECRET
JWT_ACCESS_EXPIRES_IN=15m
NODE_ENV=production
CLIENT_ORIGIN=https://your-project.vercel.app
PUBLIC_APP_URL=https://your-project.vercel.app
```

Use a MySQL host reachable over the internet or a private provider supported by Vercel. Vercel serverless functions cannot access `localhost` MySQL on the developer machine.

### 4. Build and deploy

Vercel installs the backend dependencies and runs:

```bash
npm --prefix client install
npm --prefix client run build
```

No SQL migration is executed automatically. Execute migration 008 manually against the production MySQL database before testing.

### 5. Custom domain

Set `CLIENT_ORIGIN` and `PUBLIC_APP_URL` to the final HTTPS frontend/API origin. The frontend and API are intentionally same-origin in this configuration, so refresh cookies remain under `/api/auth`.
