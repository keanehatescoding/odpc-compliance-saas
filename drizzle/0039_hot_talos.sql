CREATE TABLE "setup_progress" (
	"org_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"draft" jsonb,
	"finished" boolean DEFAULT false NOT NULL,
	CONSTRAINT "setup_progress_user_id_org_id_pk" PRIMARY KEY("user_id","org_id")
);
--> statement-breakpoint
ALTER TABLE "setup_progress" ADD CONSTRAINT "setup_progress_user_id_org_id_memberships_user_id_org_id_fk" FOREIGN KEY ("user_id","org_id") REFERENCES "public"."memberships"("user_id","org_id") ON DELETE cascade ON UPDATE no action;