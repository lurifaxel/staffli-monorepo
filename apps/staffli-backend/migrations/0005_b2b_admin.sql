CREATE TABLE IF NOT EXISTS "b2b_lead_searches" (
	"id" text PRIMARY KEY NOT NULL,
	"query" text NOT NULL,
	"roles" text,
	"organization_types" text,
	"region" text,
	"extra_context" text,
	"created_at" timestamp NOT NULL DEFAULT now(),
	"updated_at" timestamp NOT NULL DEFAULT now(),
	"deleted_at" timestamp
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "b2b_leads" (
	"id" text PRIMARY KEY NOT NULL,
	"search_id" text,
	"name" text NOT NULL,
	"title" text,
	"organization" text,
	"location" text,
	"email" text,
	"phone" text,
	"source_url" text,
	"confidence" text NOT NULL DEFAULT 'medium',
	"status" text NOT NULL DEFAULT 'new',
	"notes" text,
	"created_at" timestamp NOT NULL DEFAULT now(),
	"updated_at" timestamp NOT NULL DEFAULT now(),
	"deleted_at" timestamp
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "b2b_email_drafts" (
	"id" text PRIMARY KEY NOT NULL,
	"lead_id" text,
	"from_email" text NOT NULL,
	"to_email" text NOT NULL,
	"subject" text NOT NULL,
	"body" text NOT NULL,
	"status" text NOT NULL DEFAULT 'drafted',
	"one_com_message_id" text,
	"error_message" text,
	"created_at" timestamp NOT NULL DEFAULT now(),
	"updated_at" timestamp NOT NULL DEFAULT now(),
	"deleted_at" timestamp
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "b2b_book_projects" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_name" text NOT NULL,
	"lead_id" text,
	"status" text NOT NULL DEFAULT 'active',
	"created_at" timestamp NOT NULL DEFAULT now(),
	"updated_at" timestamp NOT NULL DEFAULT now(),
	"deleted_at" timestamp
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "b2b_book_image_slots" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"title" text NOT NULL,
	"prompt" text NOT NULL,
	"status" text NOT NULL DEFAULT 'pending',
	"selected_image_id" text,
	"created_at" timestamp NOT NULL DEFAULT now(),
	"updated_at" timestamp NOT NULL DEFAULT now(),
	"deleted_at" timestamp
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "b2b_book_images" (
	"id" text PRIMARY KEY NOT NULL,
	"slot_id" text NOT NULL,
	"prompt" text NOT NULL,
	"storage_url" text NOT NULL,
	"source" text NOT NULL,
	"created_at" timestamp NOT NULL DEFAULT now(),
	"updated_at" timestamp NOT NULL DEFAULT now(),
	"deleted_at" timestamp
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "b2b_leads" ADD CONSTRAINT "b2b_leads_search_id_b2b_lead_searches_id_fk" FOREIGN KEY ("search_id") REFERENCES "public"."b2b_lead_searches"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "b2b_email_drafts" ADD CONSTRAINT "b2b_email_drafts_lead_id_b2b_leads_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."b2b_leads"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "b2b_book_projects" ADD CONSTRAINT "b2b_book_projects_lead_id_b2b_leads_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."b2b_leads"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "b2b_book_image_slots" ADD CONSTRAINT "b2b_book_image_slots_project_id_b2b_book_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."b2b_book_projects"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "b2b_book_images" ADD CONSTRAINT "b2b_book_images_slot_id_b2b_book_image_slots_id_fk" FOREIGN KEY ("slot_id") REFERENCES "public"."b2b_book_image_slots"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
