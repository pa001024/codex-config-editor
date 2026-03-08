<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Codex Config Editor

This project is a Vite + React app for editing TOML from a remote JSON Schema.
It includes a small backend proxy endpoint at `/api/proxy` for fetching schema files without browser CORS issues.

## Run Locally

**Prerequisites:** Node.js 20+

1. Install dependencies:
   `npm install`
2. Run the app:
   `npm run dev`

## Deploy to Vercel

- Frontend build output: `dist`
- Backend function: `api/proxy.ts`
- Required environment variables: none

Vercel uses `vercel.json` to build the SPA and preserve client-side routing while keeping `/api/proxy` available as a serverless function.
