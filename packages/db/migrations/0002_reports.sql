CREATE TABLE `reports` (
	`id` text PRIMARY KEY NOT NULL,
	`type` text NOT NULL,
	`doc_id` text,
	`summary` text NOT NULL,
	`payload` text NOT NULL,
	`fingerprint` text NOT NULL,
	`agent` text,
	`status` text DEFAULT 'received' NOT NULL,
	`resolution` text,
	`created_at` integer NOT NULL,
	`resolved_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `reports_fingerprint_idx` ON `reports` (`fingerprint`);--> statement-breakpoint
CREATE INDEX `reports_status_idx` ON `reports` (`status`,`created_at`);--> statement-breakpoint
CREATE INDEX `reports_doc_idx` ON `reports` (`doc_id`);