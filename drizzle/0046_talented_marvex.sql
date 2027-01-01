ALTER TYPE "public"."subject_request_kind" ADD VALUE 'automated';--> statement-breakpoint
ALTER TYPE "public"."subject_request_kind" ADD VALUE 'anonymity';--> statement-breakpoint
ALTER TABLE "subject_requests" ADD COLUMN "representative_authority" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "subject_requests" ADD COLUMN "reviewed_by" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "subject_requests" ADD COLUMN "review_considered" text DEFAULT '' NOT NULL;