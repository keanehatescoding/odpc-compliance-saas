CREATE TYPE "public"."org_kind" AS ENUM('private', 'charity', 'public');--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "kind" "org_kind" DEFAULT 'private' NOT NULL;