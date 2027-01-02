CREATE TYPE "public"."ai_risk" AS ENUM('high', 'lower');--> statement-breakpoint
ALTER TABLE "processing_activities" ADD COLUMN "uses_ai" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "processing_activities" ADD COLUMN "ai_system" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "processing_activities" ADD COLUMN "ai_risk" "ai_risk";--> statement-breakpoint
ALTER TABLE "processing_activities" ADD COLUMN "ai_notice" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "processing_activities" ADD COLUMN "ai_training_data" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "processing_activities" ADD COLUMN "ai_reviewer" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "processing_activities" ADD COLUMN "ai_assessed_on" date;--> statement-breakpoint
ALTER TABLE "processing_activities" ADD CONSTRAINT "processing_activities_ai_use_check" CHECK ("processing_activities"."uses_ai" or ("processing_activities"."ai_system" = '' and "processing_activities"."ai_risk" is null and "processing_activities"."ai_notice" = '' and "processing_activities"."ai_training_data" = '' and "processing_activities"."ai_reviewer" = '' and "processing_activities"."ai_assessed_on" is null));--> statement-breakpoint
ALTER TABLE "dpias" ADD COLUMN "reviewed_on" date;