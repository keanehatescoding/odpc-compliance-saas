CREATE TYPE "public"."sharing_direction" AS ENUM('give', 'receive', 'both');--> statement-breakpoint
CREATE TYPE "public"."sharing_frequency" AS ENUM('routine', 'one_off');--> statement-breakpoint
ALTER TYPE "public"."activity_area" ADD VALUE 'sharing' BEFORE 'team';--> statement-breakpoint
CREATE TABLE "sharing_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"activity_id" uuid,
	"recipient" text NOT NULL,
	"direction" "sharing_direction" DEFAULT 'give' NOT NULL,
	"frequency" "sharing_frequency" DEFAULT 'routine' NOT NULL,
	"outside_kenya" boolean DEFAULT false NOT NULL,
	"data_shared" text DEFAULT '' NOT NULL,
	"purpose" text DEFAULT '' NOT NULL,
	"retention" text DEFAULT '' NOT NULL,
	"safeguards" text DEFAULT '' NOT NULL,
	"legal_duty" text DEFAULT '' NOT NULL,
	"requested_on" date,
	"request_ref" text DEFAULT '' NOT NULL,
	"agreement_signed_on" date,
	"agreement_ref" text DEFAULT '' NOT NULL,
	"started_on" date,
	"review_on" date,
	"notes" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "sharing_records" ADD CONSTRAINT "sharing_records_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sharing_records" ADD CONSTRAINT "sharing_records_activity_id_processing_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."processing_activities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sharing_records_org_idx" ON "sharing_records" USING btree ("org_id");--> statement-breakpoint
CREATE INDEX "sharing_records_activity_idx" ON "sharing_records" USING btree ("activity_id");