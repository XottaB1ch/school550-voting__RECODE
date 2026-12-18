# Backend

TypeScript/Node.js server scaffold using Hono and Prisma with MariaDB.

## Setup

```powershell
npm install
Copy-Item .env.example .env
npm run prisma:generate
```

Update `DATABASE_URL` in `.env` before connecting to a database. The Prisma
schema intentionally contains no models yet.

## Commands

```powershell
npm run dev
npm run build
npm start
npm run lint
npm run prisma:validate
```

The server listens on `http://localhost:3000` by default. Set `PORT` in `.env`
to change it. No API routes are defined yet.
