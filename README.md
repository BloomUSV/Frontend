# Research Resource Manager Frontend

React, TypeScript, Vite, and Material UI frontend for the Research Resource
Manager.

## Setup

1. Install Node.js and pnpm, then run `pnpm install`.
2. Start the API from the separate backend repository. The frontend expects it
   at `http://localhost:3001/api` by default.
3. If the API uses a different address, set `VITE_API_BASE_URL` to its
   `/api` URL. For local development, create `.env.local` with:

   ```text
   VITE_API_BASE_URL=http://localhost:3001/api
   ```

4. Run `pnpm dev` and open the URL printed by Vite (port 8443 by default).
   Use `http://localhost` rather than `http://127.0.0.1` so the browser sends
   the API's HttpOnly session cookie.

## Checks

- `pnpm test` runs the frontend tests.
- `pnpm build` creates the production build.

The backend's `FRONTEND_ORIGIN` setting must match the exact origin used by
the browser.

## Security headers

The Vite development server binds to `localhost` by default; set
`FIGMA_DEV_SERVER_HOST` only when the development environment requires another
interface. The development server and Vite preview send CSP, clickjacking,
MIME-sniffing, and referrer-policy headers. These headers are not embedded in
the static files produced by `pnpm build`; configure equivalent headers at the
production hosting or reverse-proxy layer. The development CSP permits Vite's
HMR requirements and is intentionally less restrictive than the preview CSP.
