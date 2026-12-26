# Deploying to Render

This project is pre-configured for **Render** with Node.js 22, built-in SQLite (`node:sqlite`), and persistent resume storage.

## 1. Push or Upload the Project
1. Export or push this project folder to a **GitHub** (or GitLab) repository.
   - Make sure `node_modules/`, `dist/`, `data/`, and `.env` are excluded (already handled by `.gitignore`).

## 2. Create the Service on Render
### Option A — Blueprint (Recommended)
1. In Render, click **New → Blueprint** and select your repository.
2. Render automatically reads `render.yaml`, configures Node 22, sets up the build/start commands, mounts a 1 GB persistent disk at `/var/data` for SQLite + uploaded resumes, and enables the `/api/health` check.

### Option B — Manual Web Service
- **Runtime:** Node (Node 22, pinned via `.node-version` and `package.json`)
- **Build Command:** `npm install && npm run build`
- **Start Command:** `node server.ts`
- **Health Check Path:** `/api/health`

## 3. Environment Variables (Render → Environment)
Set these secrets before sharing publicly:
- `NODE_ENV` = `production`
- `ADMIN_EMAIL` = your admin login email
- `ADMIN_PASSWORD` = a strong password (8+ characters)
- `DATA_DIR` = `/var/data` (when using a Render Persistent Disk; otherwise defaults to `./data`)

> **Important:** Without a Persistent Disk on Render's free tier, SQLite data and uploaded resume files reset whenever the service restarts or redeploys.
