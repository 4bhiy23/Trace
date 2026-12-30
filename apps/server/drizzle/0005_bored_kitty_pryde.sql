ALTER TABLE "canvas" ADD COLUMN "is_public" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "project" ADD COLUMN "is_public" boolean DEFAULT false NOT NULL;