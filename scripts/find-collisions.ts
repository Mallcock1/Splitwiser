import { readFileSync } from "node:fs";
import { parseSplitwiseCsv } from "../lib/csv";

const csv = readFileSync(process.argv[2] ?? "C:/Users/matth/Downloads/milano_2026-04-21_export.csv", "utf8");
const parsed = parseSplitwiseCsv(csv, { matt: "Matthew", becky: "Rebecca" });

const byHash = new Map<string, any[]>();
for (const r of parsed.rows) {
  const arr = byHash.get(r.source_hash) ?? [];
  arr.push(r);
  byHash.set(r.source_hash, arr);
}

console.log(`Total parsed: ${parsed.rows.length}`);
console.log(`Unique hashes: ${byHash.size}`);
let collisions = 0;
for (const [h, arr] of byHash) {
  if (arr.length > 1) {
    collisions++;
    console.log(`\nHash ${h} — ${arr.length} rows:`);
    for (const r of arr) console.log("  ", JSON.stringify(r));
  }
}
console.log(`\nCollision groups: ${collisions}`);
