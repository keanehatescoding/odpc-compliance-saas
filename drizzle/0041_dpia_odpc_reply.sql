ALTER TABLE "dpias" ADD COLUMN "odpc_replied_on" date;--> statement-breakpoint
ALTER TABLE "dpias" ADD COLUMN "odpc_reply" text DEFAULT '' NOT NULL;