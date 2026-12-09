-- Full-text index over every document. Drizzle does not model virtual tables,
-- so this migration is written by hand. The sync script refills it from `docs`.
CREATE VIRTUAL TABLE `docs_fts` USING fts5(
	`id` UNINDEXED,
	`title`,
	`summary`,
	`body`,
	tokenize = 'porter unicode61'
);
