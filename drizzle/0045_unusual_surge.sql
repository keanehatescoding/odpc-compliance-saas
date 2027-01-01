ALTER TYPE "public"."subject_request_outcome" ADD VALUE 'restricted' BEFORE 'declined';--> statement-breakpoint
ALTER TABLE "subject_requests" ADD COLUMN "lift_told_on" date;--> statement-breakpoint
ALTER TABLE "subject_requests" ADD COLUMN "lifted_on" date;--> statement-breakpoint
ALTER TABLE "subject_requests" ADD COLUMN "lift_notes" text DEFAULT '' NOT NULL;