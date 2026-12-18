# Backend

TypeScript/Node.js server scaffold using Hono and Prisma with MariaDB.

## Setup

```powershell
npm install
Copy-Item .env.example .env
npm run prisma:generate
```

Update `DATABASE_URL` in `.env` before connecting to a database.

## Commands

```powershell
npm run dev
npm run build
npm start
npm run lint
npm run prisma:validate
```
