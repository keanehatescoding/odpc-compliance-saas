ALTER TABLE "policies" ADD COLUMN "published_on" date;--> statement-breakpoint
ALTER TABLE "policies" ADD COLUMN "published_at" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "policies" ADD COLUMN "topics" text[] DEFAULT '{}'::text[] NOT NULL;