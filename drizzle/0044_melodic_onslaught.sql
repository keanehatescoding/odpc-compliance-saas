CREATE TYPE "public"."third_party_answer" AS ENUM('told', 'not_told', 'not_shared');--> statement-breakpoint
ALTER TABLE "subject_requests" ADD COLUMN "third_parties" "third_party_answer";--> statement-breakpoint
ALTER TABLE "subject_requests" ADD COLUMN "third_parties_told_on" date;--> statement-breakpoint
ALTER TABLE "subject_requests" ADD COLUMN "third_parties_notes" text DEFAULT '' NOT NULL;