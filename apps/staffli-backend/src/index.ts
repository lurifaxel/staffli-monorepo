import { Hono } from "hono"
import { cors } from "hono/cors"
import { onError } from "stoker/middlewares"
import { requestId } from 'hono/request-id'

import { ENV_VARS, Environment } from "./env"
import generatePreviewRoute from "./routes/generate-preview-route"
import previews from "./routes/previews"
import orders from "./routes/orders"
import status from "./routes/status"
import stripeWebhook from "./routes/stripe-webhook"
import payments from "./routes/payments"
import contact_emails from "./routes/contact-emails"
import b2b from "./routes/b2b"

const MAIN_DOMAIN = "staffli.se"
const isProduction = (env: Environment) => {
  return env.IS_PRODUCTION
}

const isEligibleDomain = (env: Environment, origin: string) => {
  if (isProduction(env)) {
    return (
      origin === `https://${MAIN_DOMAIN}` || origin.endsWith(`.${MAIN_DOMAIN}`)
    )
  }
  return origin.startsWith("http://localhost:")
}
const app = new Hono()
  .use('*', requestId())
  .use(async (c, next) => {
    ENV_VARS(c.env)
    await next()
  })
  .use(
    "/*",
    cors({
      origin: (origin, c) => {
        return isEligibleDomain(ENV_VARS(c.env), origin) ? origin : null
      },
      credentials: true,
      exposeHeaders: ["Content-Length", "X-Requested-With", "Content-Type"],
      maxAge: 86400,
      allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
      allowHeaders: ["Content-Type", "Authorization", "Accept"]
    })
  )
  .route("/generate_preview", generatePreviewRoute)
  .route("/previews", previews)
  .route("/orders", orders)
  .route("/status", status)
  .route("/webhooks/stripe", stripeWebhook)
  .route("/payments", payments)
  .route("/contact_emails", contact_emails)
  .route("/b2b", b2b)
  .onError(onError)

export default app
