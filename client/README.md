# Gather frontend

The Gather frontend is a React and Vite application.

## Setup

```powershell
npm install
copy .env.example .env
npm run dev
```

Set `VITE_API_URL` to the backend API base, for example `http://localhost:5000/api`.

The frontend:
- Keeps the access token in memory.
- Uses credentials for HTTP-only refresh and guest cookies.
- Attempts one shared refresh operation after an eligible 401 response.
- Never stores refresh tokens in localStorage or sessionStorage.

## Build

```powershell
npm run build
npm run preview
```
