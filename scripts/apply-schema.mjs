import { readFileSync } from "node:fs";
import { db } from "@vercel/postgres";

const schema = readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8");
const client = await db.connect();
try {
  await client.query(schema);
  console.log("Schema applied successfully.");
} finally {
  client.release();
}
