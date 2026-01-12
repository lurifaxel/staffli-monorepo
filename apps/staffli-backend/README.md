
# Coloring book lab - Backend

This is the backend of staffli-web. It could also be used for other frontends in the future. It's written using
* Typescript
* [Hono](https://hono.dev/) RPC for end to end compile time type safety
* [Zod](https://github.com/colinhacks/zod) for schema validation

It's deployed to Cloudflare. Implementation is somewhat tied to Cloudflare. There are some limitations but also some benefits to this.

One limitation is that environment variables are not global, you thus have to think through how to pass your environment variables to where they are used.

## How to run the app

1. Clone the repository
2. Create the .dev.vars.local file with the following content:

```dotenv
DATABASE_URL=<DB_URL>

OPENAI_API_KEY=<OPENAI_API_KEY>
STRIPE_SECRET_KEY=<STRIPE_KEY>
STRIPE_SIGNING_SECRET=whsec_<THE_SECRTET_PART>

# This can't be found in Google Cloud Console - find it in .env files or rotate!
GCP_KEY_FILENAME=<GCP base64 encoded key>

#trigger.dev personal secret key for dev
TRIGGER_SECRET_KEY=<your personal trigger.dev secrect key>

# CloudPrinter Test environment (sandbox)
CLOUDPRINTER_API_KEY=<Cloud printer API key>

RESEND_API_KEY=re_<THE_SCRET_PART>

```

The DB URL should be in the following format

```
postgresql://<PGUSER>:<PGPASSWORD>@<PGHOST>/<PGDATABASE>?sslmode=require
```

Example:

```
postgresql://neondb_owner:MY_PASSWORD@foo.us-east-1.aws.neon.tech/my_db?sslmode=require
```

For the base64 encoding of the GCP service account key, ask Donny or Axel.

3. Run the following commands:

```bash
* `pnpm install`
* `pnpm run dev`
```

## Database migrations

```sh
npx drizzle-kit generate
npx drizzle-kit migrate
```

## Non-prod environment

There is a non-prod environment that auto-deploys on Cloudflare when changes land on `main`.
Database migrations for non-prod are controlled by environment variables in that environment.
If you need a migration to run there, ensure the relevant env vars are set in your local environment and run commands locally.

## Stripe
Follow the guide here
Install and login to Stripe via the CLI
```dotenv
brew install stripe/stripe-cli/stripe

stripe login
```


```
stripe listen --forward-to  http://localhost:8787/webhooks/stripe
```
