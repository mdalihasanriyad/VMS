# Robi Vehicle Distribution (Phase 7)
Upgrading with existing data: run `npm run reserve` once.
## Run locally (Node 24)
1. `npm install`
2. Copy `.env.example` to `.env` and fill it in. JWT_SECRET: `openssl rand -hex 32`
3. `npm run seed`
4. `npm run dev:api` and, in a second terminal, `npm run dev`
## Deploy
Push to GitHub, import into Vercel, set MONGODB_URI and JWT_SECRET, allow access in Atlas Network Access.
## Check after setup
- GET /api/health returns {"database":true}
- GET /api/dashboard signed out returns 401
- Five wrong passwords lock the account for 15 minutes

## Backup and recovery
Free Atlas clusters have no automated backups. Use a paid tier with backups, or run daily with MongoDB Database Tools:
`mongodump --uri="$MONGODB_URI" --gzip --archive=robi-YYYY-MM-DD.gz`
Restore into an empty test database first: `mongorestore --uri="$TEST_URI" --gzip --archive=FILE`
Backups contain personal contact details: encrypt them and limit access.
## Before go-live
- Use a separate database for testing and a database user limited to this application
- Test each role, two simultaneous conflicting bookings, a full monthly import and a restore

## Database
Use MongoDB Atlas. Transactions need a replica set, so a standalone local MongoDB will not work.
After the first successful `npm install`, commit `package-lock.json`, then run `npm audit`.
# VMS


MONGODB_URI=mongodb+srv://riyad501894_db_user:ad2Naiq3mgAUkNnd@robi.sgv07z5.mongodb.net/
JWT_SECRET=9ad72a396749a03fb32da3eb87e39a6867533a532a37b36c617752893b8257608bd35c127712734e6df0dd0d6648a9471d1f5ff3eec089602d12b0b68ab52025
SEED_ADMIN_NAME=Riyad
SEED_ADMIN_EMAIL=riyad501894@gmail.com
SEED_ADMIN_PASSWORD='Mr0961@#Riyad'
# ad2Naiq3mgAUkNnd
# riyad501894_db_user
