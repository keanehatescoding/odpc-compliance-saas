CREATE TABLE "review_reminder_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"cause" text NOT NULL,
	"recipients" text[] NOT NULL,
	"claimed_at" timestamp with time zone NOT NULL,
	"sent_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "dpias" ADD COLUMN "new_risks_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "review_reminder_log" ADD CONSTRAINT "review_reminder_log_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "review_reminder_log_unique_idx" ON "review_reminder_log" USING btree ("item_id","cause");--> statement-breakpoint
CREATE INDEX "review_reminder_log_org_idx" ON "review_reminder_log" USING btree ("org_id","sent_at");