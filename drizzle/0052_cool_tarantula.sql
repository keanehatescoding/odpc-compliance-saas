ALTER TYPE "public"."disposal_method" ADD VALUE 'none';--> statement-breakpoint
ALTER TYPE "public"."disposal_reason" ADD VALUE 'none';--> statement-breakpoint
ALTER TABLE "complaints" ADD COLUMN "review_applied_on" date;--> statement-breakpoint
ALTER TABLE "complaints" ADD COLUMN "review_outcome" text DEFAULT '' NOT NULL;