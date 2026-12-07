import { task } from "@trigger.dev/sdk/v3"
import { ImapFlow } from "imapflow"
import MailComposer from "nodemailer/lib/mail-composer"
import { database } from "../db"
import { Environment } from "../env"
import { b2bEmailDrafts } from "../db/schema/b2b"
import { eq } from "drizzle-orm"

type DraftPayload = {
  draftId: string
  env: Environment
}

export const createOneComDraftTask = task({
  id: "create-onecom-draft",
  run: async ({ draftId, env }: DraftPayload) => {
    const db = database(env.DATABASE_URL)
    const draft = await db.query.b2bEmailDrafts.findFirst({
      where: (drafts, { eq }) => eq(drafts.id, draftId)
    })

    if (!draft) {
      throw new Error(`Draft not found: ${draftId}`)
    }

    const mailComposer = new MailComposer({
      from: draft.fromEmail,
      to: draft.toEmail,
      subject: draft.subject,
      text: draft.body
    })

    const message = await mailComposer.compile().build()

    const imapClient = new ImapFlow({
      host: env.ONE_COM_IMAP_HOST,
      port: Number(env.ONE_COM_IMAP_PORT),
      secure: env.ONE_COM_IMAP_SECURE === "true",
      auth: {
        user: env.ONE_COM_IMAP_USER,
        pass: env.ONE_COM_IMAP_PASSWORD
      }
    })

    try {
      await imapClient.connect()
      const draftMailbox = env.ONE_COM_DRAFTS_MAILBOX ?? "Drafts"
      const messageId = await imapClient.append(draftMailbox, message, {
        flags: ["\\Draft"]
      })

      await db
        .update(b2bEmailDrafts)
        .set({
          status: "pushed",
          oneComMessageId: String(messageId),
          errorMessage: null
        })
        .where(eq(b2bEmailDrafts.id, draftId))

      return { draftId, messageId }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown IMAP error"
      await db
        .update(b2bEmailDrafts)
        .set({
          status: "failed",
          errorMessage: message
        })
        .where(eq(b2bEmailDrafts.id, draftId))
      throw error
    } finally {
      await imapClient.logout().catch(() => undefined)
    }
  }
})
