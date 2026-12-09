CREATE TABLE `docs` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`slug` text NOT NULL,
	`title` text NOT NULL,
	`summary` text NOT NULL,
	`status` text NOT NULL,
	`level` text,
	`scale` text NOT NULL,
	`when_condition` text,
	`tags` text NOT NULL,
	`sources` text NOT NULL,
	`body` text NOT NULL,
	`sync_id` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `docs_kind_idx` ON `docs` (`kind`);--> statement-breakpoint
CREATE TABLE `links` (
	`from_id` text NOT NULL,
	`to_id` text NOT NULL,
	`rel` text NOT NULL,
	`position` integer NOT NULL,
	`need` text,
	`scale` text,
	`when_condition` text,
	`note` text,
	`sync_id` text NOT NULL,
	PRIMARY KEY(`from_id`, `to_id`, `rel`)
);
--> statement-breakpoint
CREATE INDEX `links_to_idx` ON `links` (`to_id`);