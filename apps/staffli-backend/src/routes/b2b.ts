import { Hono } from "hono"
import { zValidator } from "@hono/zod-validator"
import { z } from "zod"
import { database } from "../db"
import { ENV_VARS } from "../env"
import {
  b2bBookImageSlots,
  b2bBookImages,
  b2bBookProjects,
  b2bEmailDrafts,
  b2bLeads,
  b2bLeadSearches,
  leadStatusEnum
} from "../db/schema/b2b"
import { count, desc, eq } from "drizzle-orm"
import { findLeadsFromSearch } from "../services/b2b-lead-search-service"
import { createOneComDraftTask } from "../trigger/create-onecom-draft-task"
import { generateImage, generateText } from "../services/openai-service"
import { BucketService } from "../services/bucketService"
import { GCPStorageClient } from "../clients/google-cloud-storage"

const leadSearchSchema = z.object({
  roles: z.string().min(2),
  organizationTypes: z.string().min(2),
  region: z.string().optional(),
  extraContext: z.string().optional()
})

const leadUpdateSchema = z.object({
  status: z.enum(leadStatusEnum).optional(),
  notes: z.string().optional()
})

const leadQuerySchema = z.object({
  status: z.enum(leadStatusEnum).optional(),
  searchId: z.string().optional()
})

const emailDraftSchema = z.object({
  leadId: z.string(),
  fromEmail: z.string().email(),
  subject: z.string().optional(),
  body: z.string().optional(),
  templateContext: z.string().optional()
})

const bookProjectSchema = z.object({
  organizationName: z.string().min(2),
  leadId: z.string().optional(),
  slots: z
    .array(
      z.object({
        title: z.string().min(1),
        prompt: z.string().min(5)
      })
    )
    .min(1)
})

const slotPromptSchema = z.object({
  prompt: z.string().min(5)
})

const editImageSchema = z.object({
  instruction: z.string().min(5),
  baseImageId: z.string().optional()
})

const selectImageSchema = z.object({
  imageId: z.string().min(1)
})

const app = new Hono()

app.post("/lead-searches", zValidator("json", leadSearchSchema), async (c) => {
  const envVars = ENV_VARS(c.env)
  const input = c.req.valid("json")
  const db = database(envVars.DATABASE_URL)

  const searchQuery = `${input.roles} at ${input.organizationTypes} ${input.region ?? ""}`
  const [search] = await db
    .insert(b2bLeadSearches)
    .values({
      query: searchQuery,
      roles: input.roles,
      organizationTypes: input.organizationTypes,
      region: input.region,
      extraContext: input.extraContext
    })
    .returning()

  const leads = await findLeadsFromSearch(envVars, input)

  if (leads.length === 0) {
    return c.json({ searchId: search.id, leads: [] }, 200)
  }

  const insertedLeads = await db
    .insert(b2bLeads)
    .values(
      leads.map((lead) => ({
        searchId: search.id,
        name: lead.name,
        title: lead.title,
        organization: lead.organization,
        location: lead.location,
        email: lead.email,
        phone: lead.phone,
        sourceUrl: lead.sourceUrl,
        confidence: lead.confidence,
        status: "new"
      }))
    )
    .returning()

  return c.json({ searchId: search.id, leads: insertedLeads }, 201)
})

app.get("/leads", zValidator("query", leadQuerySchema), async (c) => {
  const envVars = ENV_VARS(c.env)
  const db = database(envVars.DATABASE_URL)
  const query = c.req.valid("query")

  const whereClauses: Array<ReturnType<typeof eq>> = []
  if (query.status) {
    whereClauses.push(eq(b2bLeads.status, query.status))
  }
  if (query.searchId) {
    whereClauses.push(eq(b2bLeads.searchId, query.searchId))
  }

  const leads = await db.query.b2bLeads.findMany({
    where: (leads, { and }) => (whereClauses.length ? and(...whereClauses) : undefined),
    orderBy: (leads, { desc }) => desc(leads.createdAt)
  })

  return c.json({ leads }, 200)
})

app.patch(
  "/leads/:id",
  zValidator("json", leadUpdateSchema),
  async (c) => {
    const envVars = ENV_VARS(c.env)
    const db = database(envVars.DATABASE_URL)
    const input = c.req.valid("json")
    const leadId = c.req.param("id")

    const [lead] = await db
      .update(b2bLeads)
      .set({
        status: input.status,
        notes: input.notes
      })
      .where(eq(b2bLeads.id, leadId))
      .returning()

    if (!lead) {
      return c.json({ message: "Lead not found" }, 404)
    }

    return c.json({ lead }, 200)
  }
)

app.get("/pipeline", async (c) => {
  const envVars = ENV_VARS(c.env)
  const db = database(envVars.DATABASE_URL)

  const totals = await db
    .select({
      status: b2bLeads.status,
      count: count()
    })
    .from(b2bLeads)
    .groupBy(b2bLeads.status)

  const summary = leadStatusEnum.map((status) => ({
    status,
    count: totals.find((row) => row.status === status)?.count ?? 0
  }))

  const total = summary.reduce((sum, row) => sum + row.count, 0)

  return c.json({ total, summary }, 200)
})

app.post("/email-drafts", zValidator("json", emailDraftSchema), async (c) => {
  const envVars = ENV_VARS(c.env)
  const db = database(envVars.DATABASE_URL)
  const input = c.req.valid("json")

  const lead = await db.query.b2bLeads.findFirst({
    where: (leads, { eq }) => eq(leads.id, input.leadId)
  })

  if (!lead) {
    return c.json({ message: "Lead not found" }, 404)
  }

  if (!lead.email) {
    return c.json({ message: "Lead email missing" }, 422)
  }

  const templatePrompt = `
Write a concise, friendly B2B sales outreach email.
Lead: ${lead.name ?? "there"}
Title: ${lead.title ?? ""}
Organization: ${lead.organization ?? ""}
Location: ${lead.location ?? ""}
Context: ${input.templateContext ?? ""}
Goal: schedule a 15-minute discovery call and highlight fulfillment + season book creation.
Return only the email body text.`

  const body = input.body ?? (await generateText(envVars, templatePrompt)).trim()
  const subject =
    input.subject ??
    `Partnership opportunity for ${lead.organization ?? "your organization"}`

  const [draft] = await db
    .insert(b2bEmailDrafts)
    .values({
      leadId: lead.id,
      fromEmail: input.fromEmail,
      toEmail: lead.email,
      subject,
      body,
      status: "drafted"
    })
    .returning()

  await createOneComDraftTask.trigger({ draftId: draft.id, env: envVars })

  return c.json({ draft }, 201)
})

app.get("/email-drafts", async (c) => {
  const envVars = ENV_VARS(c.env)
  const db = database(envVars.DATABASE_URL)
  const drafts = await db.query.b2bEmailDrafts.findMany({
    orderBy: (drafts, { desc }) => desc(drafts.createdAt)
  })

  return c.json({ drafts }, 200)
})

app.post("/book-projects", zValidator("json", bookProjectSchema), async (c) => {
  const envVars = ENV_VARS(c.env)
  const db = database(envVars.DATABASE_URL)
  const input = c.req.valid("json")

  const [project] = await db
    .insert(b2bBookProjects)
    .values({
      organizationName: input.organizationName,
      leadId: input.leadId
    })
    .returning()

  const slots = await db
    .insert(b2bBookImageSlots)
    .values(
      input.slots.map((slot) => ({
        projectId: project.id,
        title: slot.title,
        prompt: slot.prompt,
        status: "pending"
      }))
    )
    .returning()

  return c.json({ project, slots }, 201)
})

app.get("/book-projects", async (c) => {
  const envVars = ENV_VARS(c.env)
  const db = database(envVars.DATABASE_URL)

  const projects = await db.query.b2bBookProjects.findMany({
    orderBy: (projects, { desc }) => desc(projects.createdAt)
  })

  const projectIds = projects.map((project) => project.id)
  const slots = projectIds.length
    ? await db.query.b2bBookImageSlots.findMany({
        where: (slots, { inArray }) => inArray(slots.projectId, projectIds),
        orderBy: (slots, { desc }) => desc(slots.createdAt)
      })
    : []

  const slotIds = slots.map((slot) => slot.id)
  const images = slotIds.length
    ? await db.query.b2bBookImages.findMany({
        where: (images, { inArray }) => inArray(images.slotId, slotIds),
        orderBy: (images, { desc }) => desc(images.createdAt)
      })
    : []

  const slotsByProject = slots.reduce<Record<string, typeof slots>>((acc, slot) => {
    acc[slot.projectId] = acc[slot.projectId] || []
    acc[slot.projectId].push(slot)
    return acc
  }, {})

  const imagesBySlot = images.reduce<Record<string, typeof images>>((acc, image) => {
    acc[image.slotId] = acc[image.slotId] || []
    acc[image.slotId].push(image)
    return acc
  }, {})

  const response = projects.map((project) => ({
    ...project,
    slots: (slotsByProject[project.id] ?? []).map((slot) => ({
      ...slot,
      images: imagesBySlot[slot.id] ?? []
    }))
  }))

  return c.json({ projects: response }, 200)
})

app.patch(
  "/book-image-slots/:id",
  zValidator("json", slotPromptSchema),
  async (c) => {
    const envVars = ENV_VARS(c.env)
    const db = database(envVars.DATABASE_URL)
    const slotId = c.req.param("id")
    const input = c.req.valid("json")

    const [slot] = await db
      .update(b2bBookImageSlots)
      .set({ prompt: input.prompt })
      .where(eq(b2bBookImageSlots.id, slotId))
      .returning()

    if (!slot) {
      return c.json({ message: "Slot not found" }, 404)
    }

    return c.json({ slot }, 200)
  }
)

app.post("/book-image-slots/:id/generate", async (c) => {
  const envVars = ENV_VARS(c.env)
  const db = database(envVars.DATABASE_URL)
  const slotId = c.req.param("id")

  const slot = await db.query.b2bBookImageSlots.findFirst({
    where: (slots, { eq }) => eq(slots.id, slotId)
  })

  if (!slot) {
    return c.json({ message: "Slot not found" }, 404)
  }

  await db
    .update(b2bBookImageSlots)
    .set({ status: "generating" })
    .where(eq(b2bBookImageSlots.id, slotId))

  const imageResponse = await generateImage(envVars, slot.prompt, "high")
  const storageClient = new GCPStorageClient({
    keyFilename: envVars.GCP_KEY_FILENAME,
    projectId: envVars.GCP_PROJECT_ID,
    bucketName: envVars.GCP_BUCKET_NAME
  })
  const bucketService = new BucketService(storageClient)

  const imageId = crypto.randomUUID()
  const storagePath = `b2b/projects/${slot.projectId}/slots/${slotId}/${imageId}.png`
  const storageUrl = await bucketService.saveToBucket(
    imageResponse.base64,
    storagePath,
    "image/png"
  )

  const [image] = await db
    .insert(b2bBookImages)
    .values({
      slotId,
      prompt: imageResponse.prompt,
      storageUrl,
      source: "generated"
    })
    .returning()

  await db
    .update(b2bBookImageSlots)
    .set({ status: "ready", selectedImageId: image.id })
    .where(eq(b2bBookImageSlots.id, slotId))

  return c.json({ image }, 201)
})

app.post(
  "/book-image-slots/:id/edit",
  zValidator("json", editImageSchema),
  async (c) => {
    const envVars = ENV_VARS(c.env)
    const db = database(envVars.DATABASE_URL)
    const slotId = c.req.param("id")
    const input = c.req.valid("json")

    const slot = await db.query.b2bBookImageSlots.findFirst({
      where: (slots, { eq }) => eq(slots.id, slotId)
    })

    if (!slot) {
      return c.json({ message: "Slot not found" }, 404)
    }

    const baseImage =
      input.baseImageId &&
      (await db.query.b2bBookImages.findFirst({
        where: (images, { eq }) => eq(images.id, input.baseImageId)
      }))

    const editPrompt = `
Update this prompt with the requested edit while keeping the core theme intact.
Original prompt: ${slot.prompt}
Edit instruction: ${input.instruction}
Return only the updated prompt.`

    const updatedPrompt = (await generateText(envVars, editPrompt)).trim()
    const imageResponse = await generateImage(envVars, updatedPrompt, "high")
    const storageClient = new GCPStorageClient({
      keyFilename: envVars.GCP_KEY_FILENAME,
      projectId: envVars.GCP_PROJECT_ID,
      bucketName: envVars.GCP_BUCKET_NAME
    })
    const bucketService = new BucketService(storageClient)

    const imageId = crypto.randomUUID()
    const storagePath = `b2b/projects/${slot.projectId}/slots/${slotId}/${imageId}.png`
    const storageUrl = await bucketService.saveToBucket(
      imageResponse.base64,
      storagePath,
      "image/png"
    )

    const [image] = await db
      .insert(b2bBookImages)
      .values({
        slotId,
        prompt: updatedPrompt,
        storageUrl,
        source: "edited"
      })
      .returning()

    await db
      .update(b2bBookImageSlots)
      .set({ status: "ready", selectedImageId: image.id })
      .where(eq(b2bBookImageSlots.id, slotId))

    return c.json({ image, baseImageId: baseImage?.id }, 201)
  }
)

app.post("/book-image-slots/:id/select", zValidator("json", selectImageSchema), async (c) => {
  const envVars = ENV_VARS(c.env)
  const db = database(envVars.DATABASE_URL)
  const slotId = c.req.param("id")
  const input = c.req.valid("json")

  const image = await db.query.b2bBookImages.findFirst({
    where: (images, { eq }) => eq(images.id, input.imageId)
  })

  if (!image) {
    return c.json({ message: "Image not found" }, 404)
  }

  const [slot] = await db
    .update(b2bBookImageSlots)
    .set({ selectedImageId: image.id, status: "ready" })
    .where(eq(b2bBookImageSlots.id, slotId))
    .returning()

  if (!slot) {
    return c.json({ message: "Slot not found" }, 404)
  }

  return c.json({ slot }, 200)
})

app.post("/book-image-slots/:id/upload", async (c) => {
  const envVars = ENV_VARS(c.env)
  const db = database(envVars.DATABASE_URL)
  const slotId = c.req.param("id")

  const slot = await db.query.b2bBookImageSlots.findFirst({
    where: (slots, { eq }) => eq(slots.id, slotId)
  })

  if (!slot) {
    return c.json({ message: "Slot not found" }, 404)
  }

  const formData = await c.req.formData()
  const file = formData.get("file")

  if (!(file instanceof File)) {
    return c.json({ message: "File is required" }, 400)
  }

  if (file.type !== "image/png") {
    return c.json({ message: "Only PNG uploads are supported" }, 400)
  }

  const bytes = await file.arrayBuffer()
  const storageClient = new GCPStorageClient({
    keyFilename: envVars.GCP_KEY_FILENAME,
    projectId: envVars.GCP_PROJECT_ID,
    bucketName: envVars.GCP_BUCKET_NAME
  })
  const bucketService = new BucketService(storageClient)

  const imageId = crypto.randomUUID()
  const storagePath = `b2b/projects/${slot.projectId}/slots/${slotId}/${imageId}-${file.name}`
  const storageUrl = await bucketService.saveToBucket(
    new Uint8Array(bytes),
    storagePath,
    "image/png"
  )

  const [image] = await db
    .insert(b2bBookImages)
    .values({
      slotId,
      prompt: slot.prompt,
      storageUrl,
      source: "uploaded"
    })
    .returning()

  await db
    .update(b2bBookImageSlots)
    .set({ selectedImageId: image.id, status: "ready" })
    .where(eq(b2bBookImageSlots.id, slotId))

  return c.json({ image }, 201)
})

export default app
