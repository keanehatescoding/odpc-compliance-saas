CREATE TYPE "public"."no_subject_notice_ground" AS ENUM('identity_unknown', 'investigation');--> statement-breakpoint
ALTER TABLE "breaches" ADD COLUMN "discovery_notes" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "breaches" ADD COLUMN "listed_data" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "breaches" ADD COLUMN "listed_data_none" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "breaches" ADD COLUMN "unlikely_confirmed" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "breaches" ADD COLUMN "no_subject_notice_ground" "no_subject_notice_ground";--> statement-breakpoint
ALTER TABLE "breaches" ADD COLUMN "no_subject_notice_reason" text DEFAULT '' NOT NULL;