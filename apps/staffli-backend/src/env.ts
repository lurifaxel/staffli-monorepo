import { z } from "zod"

const EnvironmentSchema = z.object({
  IS_PRODUCTION: z.boolean(),
  OPENAI_API_KEY: z.string(),
  STRIPE_PUBLISHABLE_KEY: z.string(),
  GCP_PROJECT_ID: z.string(),
  GCP_BUCKET_NAME: z.string(),
  CLOUDPRINTER_ORDER_TRACKING_EMAIL: z.string(),
  SERPER_API_KEY: z.string(),

  // secrets
  STRIPE_SECRET_KEY: z.string(),
  STRIPE_SIGNING_SECRET: z.string(),
  DATABASE_URL: z.string(),
  GCP_KEY_FILENAME: z.string(),
  TRIGGER_SECRET_KEY: z.string(),
  CLOUDPRINTER_API_KEY: z.string(),
  RESEND_API_KEY: z.string(),
  ONE_COM_IMAP_HOST: z.string(),
  ONE_COM_IMAP_PORT: z.string(),
  ONE_COM_IMAP_SECURE: z.string(),
  ONE_COM_IMAP_USER: z.string(),
  ONE_COM_IMAP_PASSWORD: z.string(),
  ONE_COM_DRAFTS_MAILBOX: z.string().optional(),
  ONE_COM_FROM_EMAIL: z.string()
})

export type Environment = z.infer<typeof EnvironmentSchema>

export const ENV_VARS = (env: unknown): Environment => {
  return EnvironmentSchema.parse(env)
}
