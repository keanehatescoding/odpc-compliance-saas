CREATE TYPE "public"."dpo_type" AS ENUM('internal', 'external', 'shared');--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "dpo_job_title" text;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "dpo_type" "dpo_type";