CREATE TABLE `reviews` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`report_id` text NOT NULL,
	`trigger` text NOT NULL,
	`state` text NOT NULL,
	`verdict` text,
	`confidence` text,
	`reasons` text,
	`reply` text,
	`concerns` text,
	`duplicate_of` text,
	`suggested` text,
	`change` text,
	`follow_ups` text,
	`model` text NOT NULL,
	`prompt_version` text NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL,
	`error` text,
	`raw_output` text,
	`created_at` integer NOT NULL,
	`completed_at` integer,
	FOREIGN KEY (`report_id`) REFERENCES `reports`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `reviews_auto_idx` ON `reviews` (`report_id`,`prompt_version`) WHERE "trigger" = 'auto';--> statement-breakpoint
CREATE INDEX `reviews_report_idx` ON `reviews` (`report_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `reviews_created_idx` ON `reviews` (`created_at`);