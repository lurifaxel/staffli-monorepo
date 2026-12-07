import { pgTable, text } from "drizzle-orm/pg-core"
import { createInsertSchema, createSelectSchema } from "drizzle-zod"
import { z } from "zod"
import {
  DATETIME_FIELDS,
  dateTransformer,
  nullableDateTransformer
} from "../datetime-fields"

export const leadConfidenceEnum = ["low", "medium", "high"] as const
export const leadStatusEnum = [
  "new",
  "researching",
  "contacted",
  "qualified",
  "proposal",
  "won",
  "lost"
] as const
export const emailDraftStatusEnum = ["drafted", "pushed", "failed"] as const
export const bookSlotStatusEnum = ["pending", "generating", "ready"] as const
export const bookImageSourceEnum = ["generated", "edited", "uploaded"] as const

export const b2bLeadSearches = pgTable("b2b_lead_searches", {
  id: text()
    .$defaultFn(() => crypto.randomUUID().toString())
    .primaryKey(),
  query: text().notNull(),
  roles: text(),
  organizationTypes: text(),
  region: text(),
  extraContext: text(),
  ...DATETIME_FIELDS
})

export const b2bLeads = pgTable("b2b_leads", {
  id: text()
    .$defaultFn(() => crypto.randomUUID().toString())
    .primaryKey(),
  searchId: text()
    .references(() => b2bLeadSearches.id, { onDelete: "set null" }),
  name: text().notNull(),
  title: text(),
  organization: text(),
  location: text(),
  email: text(),
  phone: text(),
  sourceUrl: text(),
  confidence: text().notNull().default("medium"),
  status: text().notNull().default("new"),
  notes: text(),
  ...DATETIME_FIELDS
})

export const b2bEmailDrafts = pgTable("b2b_email_drafts", {
  id: text()
    .$defaultFn(() => crypto.randomUUID().toString())
    .primaryKey(),
  leadId: text()
    .references(() => b2bLeads.id, { onDelete: "set null" }),
  fromEmail: text().notNull(),
  toEmail: text().notNull(),
  subject: text().notNull(),
  body: text().notNull(),
  status: text().notNull().default("drafted"),
  oneComMessageId: text(),
  errorMessage: text(),
  ...DATETIME_FIELDS
})

export const b2bBookProjects = pgTable("b2b_book_projects", {
  id: text()
    .$defaultFn(() => crypto.randomUUID().toString())
    .primaryKey(),
  organizationName: text().notNull(),
  leadId: text()
    .references(() => b2bLeads.id, { onDelete: "set null" }),
  status: text().notNull().default("active"),
  ...DATETIME_FIELDS
})

export const b2bBookImageSlots = pgTable("b2b_book_image_slots", {
  id: text()
    .$defaultFn(() => crypto.randomUUID().toString())
    .primaryKey(),
  projectId: text()
    .notNull()
    .references(() => b2bBookProjects.id, { onDelete: "cascade" }),
  title: text().notNull(),
  prompt: text().notNull(),
  status: text().notNull().default("pending"),
  selectedImageId: text(),
  ...DATETIME_FIELDS
})

export const b2bBookImages = pgTable("b2b_book_images", {
  id: text()
    .$defaultFn(() => crypto.randomUUID().toString())
    .primaryKey(),
  slotId: text()
    .notNull()
    .references(() => b2bBookImageSlots.id, { onDelete: "cascade" }),
  prompt: text().notNull(),
  storageUrl: text().notNull(),
  source: text().notNull(),
  ...DATETIME_FIELDS
})

export const insertB2bLeadSearchSchema = createInsertSchema(b2bLeadSearches)
export const selectB2bLeadSearchSchema = createSelectSchema(b2bLeadSearches).extend(
  {
    createdAt: dateTransformer,
    updatedAt: dateTransformer,
    deletedAt: nullableDateTransformer
  }
)

export const insertB2bLeadSchema = createInsertSchema(b2bLeads)
export const selectB2bLeadSchema = createSelectSchema(b2bLeads).extend({
  createdAt: dateTransformer,
  updatedAt: dateTransformer,
  deletedAt: nullableDateTransformer
})

export const insertB2bEmailDraftSchema = createInsertSchema(b2bEmailDrafts)
export const selectB2bEmailDraftSchema = createSelectSchema(b2bEmailDrafts).extend(
  {
    createdAt: dateTransformer,
    updatedAt: dateTransformer,
    deletedAt: nullableDateTransformer
  }
)

export const insertB2bBookProjectSchema = createInsertSchema(b2bBookProjects)
export const selectB2bBookProjectSchema = createSelectSchema(b2bBookProjects).extend(
  {
    createdAt: dateTransformer,
    updatedAt: dateTransformer,
    deletedAt: nullableDateTransformer
  }
)

export const insertB2bBookImageSlotSchema = createInsertSchema(b2bBookImageSlots)
export const selectB2bBookImageSlotSchema = createSelectSchema(b2bBookImageSlots).extend(
  {
    createdAt: dateTransformer,
    updatedAt: dateTransformer,
    deletedAt: nullableDateTransformer
  }
)

export const insertB2bBookImageSchema = createInsertSchema(b2bBookImages)
export const selectB2bBookImageSchema = createSelectSchema(b2bBookImages).extend(
  {
    createdAt: dateTransformer,
    updatedAt: dateTransformer,
    deletedAt: nullableDateTransformer
  }
)

export type B2BLeadSearch = z.infer<typeof selectB2bLeadSearchSchema>
export type B2BLead = z.infer<typeof selectB2bLeadSchema>
export type B2BEmailDraft = z.infer<typeof selectB2bEmailDraftSchema>
export type B2BBookProject = z.infer<typeof selectB2bBookProjectSchema>
export type B2BBookImageSlot = z.infer<typeof selectB2bBookImageSlotSchema>
export type B2BBookImage = z.infer<typeof selectB2bBookImageSchema>
