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
npm test
npm run prisma:validate
npm run prisma:migrate:dev
npm run prisma:migrate:deploy
```

Use `prisma:migrate:dev` for local development and `prisma:migrate:deploy` for deployment. The initial migration is a clean baseline for a new database; do not apply it to a database that has a different migration history without reconciling that history first.
