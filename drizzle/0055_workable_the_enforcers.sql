ALTER TABLE "transfers" ADD COLUMN "onward_terms" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "transfers" ADD COLUMN "impact_assessed_on" date;--> statement-breakpoint
ALTER TABLE "transfers" ADD COLUMN "impact_findings" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "transfers" ADD COLUMN "cloud_provider" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "transfers" ADD COLUMN "cloud_checks" text DEFAULT '' NOT NULL;