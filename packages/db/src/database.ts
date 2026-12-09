/**
 * The D1 database behind vibe.farm.
 *
 * A D1 database ID is an identifier, not a credential: it does nothing
 * without a Cloudflare login or API token for the account that owns the
 * database, so the real one is committed here.
 *
 * To deploy your own copy, create a database (`cf d1 create --name vibefarm`
 * prints its ID) and either replace the ID below or set `VIBEFARM_D1_ID` in
 * your environment. Local development needs neither: the ID only names the
 * local database file.
 */
export const DATABASE_NAME = "vibefarm";

/** Stands in until the real database exists. Works locally; remote commands refuse it. */
export const PLACEHOLDER_DATABASE_ID = "00000000-0000-4000-8000-000000000000";

const COMMITTED_DATABASE_ID = "e40c991b-42bf-4a9f-aded-8f06fee2beb9";

export const DATABASE_ID: string = (typeof process !== "undefined" && process.env?.VIBEFARM_D1_ID) || COMMITTED_DATABASE_ID;
