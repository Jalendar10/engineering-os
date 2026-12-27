# EngineeringOS Deployment Guide

## Self-Hosted Docker Compose
1. Set production secrets in `.env`:
   - `POSTGRES_PASSWORD`
   - `SECRET_KEY` (32+ random bytes)
2. Start the stack:
   ```bash
   docker compose up -d --build
   ```
3. Verify:
   - Backend Health: `http://localhost:8000/health`
   - OpenAPI Docs: `http://localhost:8000/docs`
   - Web Application: `http://localhost:3000`

## Desktop Packaging (Tauri)
To wrap the Next.js frontend as a native macOS/Windows desktop app, initialize Tauri v2 in `frontend/` pointing `devUrl` to `http://localhost:3000` and `frontendDist` to `out/`.
