CREATE TABLE `oauth_states` (
	`state` text PRIMARY KEY NOT NULL,
	`platform` text NOT NULL,
	`code_verifier` text NOT NULL,
	`expires_at` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `metric_snapshots` ADD `views_24h` integer;--> statement-breakpoint
ALTER TABLE `metric_snapshots` ADD `views_48h` integer;