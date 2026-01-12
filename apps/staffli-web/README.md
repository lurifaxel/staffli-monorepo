# Setup
## Environment variables
Secret environment variables are stored in `.env` files. The `.env` file is ignored by git, so you need to create it yourself.
```dotenv
DATABASE_URL=<DB URL>

VITE_STRIPE_PUBLISHABLE_KEY=pk_test_<FOO>

VITE_AUTH_URL=https://<SOME_NUMBER>.propelauthtest.com

VITE_BASE_API_URL=http://localhost:8787

```

# Routing

Routing is done with [Tanstack router](https://tanstack.com/router/latest/docs/framework/react/quick-start).
To regenerate the route tree run

```bash
npx @tanstack/router-cli generate
```

# Admin
## Access
- Start the backend and web apps, then visit `http://localhost:5173/admin`.
- You must log in via PropelAuth (`VITE_AUTH_URL`). If you are not in the workspace, ask for access.
- The admin UI calls the backend via `VITE_BASE_API_URL` (local: `http://localhost:8787`).

## What you can do
- **B2B Sales**: run AI lead searches, update lead status, draft One.com outreach, create book projects, and generate/edit/select/upload images per slot.
- **Orders**: browse unfulfilled orders and click `Details` to inspect line items, payment, and shipping info.
- **Previews**: review customer previews; scroll to auto-load more or use `Load Newer`.

# Facebook ads

- Run this in the console on both `staffli.se` and `www.staffli.se` to opt out of FB Pixel tracking on your local machine: `document.cookie = "disable_fb_pixel=true; path=/; expires=Fri, 31 Dec 9999 23:59:59 GMT";`
- Install [Meta pixel helper Chrome extension](https://developers.facebook.com/docs/meta-pixel/support/pixel-helper) to inspect whether Pixel is working properly and events are firing.
