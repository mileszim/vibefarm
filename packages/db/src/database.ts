/**
 * The D1 database behind vibe.farm.
 *
 * `DATABASE_ID` keys the local development database and, once the real
 * database exists, must be its UUID (`cf d1 create vibefarm` prints it).
 * Until then it is a placeholder that only works locally.
 */
export const DATABASE_NAME = "vibefarm";
export const DATABASE_ID = "00000000-0000-4000-8000-000000000000";
