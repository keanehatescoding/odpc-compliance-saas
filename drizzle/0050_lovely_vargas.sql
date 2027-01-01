CREATE TABLE "sub_processors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"processor_id" uuid NOT NULL,
	"name" text NOT NULL,
	"service" text NOT NULL,
	"location" text DEFAULT '' NOT NULL,
	"outside_kenya" boolean DEFAULT false NOT NULL,
	"authorised_on" date,
	"authorisation_ref" text DEFAULT '' NOT NULL,
	"same_terms" boolean DEFAULT false NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "sub_processors" ADD CONSTRAINT "sub_processors_processor_id_processors_id_fk" FOREIGN KEY ("processor_id") REFERENCES "public"."processors"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sub_processors_processor_idx" ON "sub_processors" USING btree ("processor_id");