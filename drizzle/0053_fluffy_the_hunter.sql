CREATE TYPE "public"."internal_complaint_kind" AS ENUM('disclosure', 'use', 'not_told', 'excessive', 'accuracy', 'rights', 'marketing', 'images', 'automated', 'other');--> statement-breakpoint
ALTER TYPE "public"."activity_area" ADD VALUE 'internal_complaint' BEFORE 'team';--> statement-breakpoint
CREATE TABLE "internal_complaints" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"activity_id" uuid,
	"kind" "internal_complaint_kind" NOT NULL,
	"received_on" date NOT NULL,
	"summary" text NOT NULL,
	"complainant" text DEFAULT '' NOT NULL,
	"on_behalf" boolean DEFAULT false NOT NULL,
	"authority_proof" text DEFAULT '' NOT NULL,
	"handled_by" text DEFAULT '' NOT NULL,
	"reply_by" date,
	"action_taken" text DEFAULT '' NOT NULL,
	"replied_on" date,
	"told_of_odpc" boolean DEFAULT false NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "internal_complaints" ADD CONSTRAINT "internal_complaints_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "internal_complaints" ADD CONSTRAINT "internal_complaints_activity_id_processing_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."processing_activities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "internal_complaints_org_idx" ON "internal_complaints" USING btree ("org_id","received_on");--> statement-breakpoint
CREATE INDEX "internal_complaints_activity_idx" ON "internal_complaints" USING btree ("activity_id");