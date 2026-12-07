/**
 * Smoke lokalny: node --experimental-strip-types scripts/smoke-parse-csv.mts [ścieżka.csv]
 */
import { createReadStream } from "fs";
import path from "path";
import { parseCarScannerCsv } from "../src/lib/import/parse-car-scanner-csv";

const fallback = path.join(
  process.env.USERPROFILE ?? "",
  "Downloads",
  "2026-05-08 11-42-56.csv",
);
const file = process.argv[2] ?? fallback;

console.log("Parsing:", file);

const result = await parseCarScannerCsv(createReadStream(file));

console.log("\n--- stats ---");
console.log(result.stats);
console.log("\n--- aggregates ---");
console.log(result.aggregates);
console.log("\n--- sample points (first 3) ---");
console.log(result.points.slice(0, 3));
console.log("\n--- sample points (around mid) ---");
const mid = Math.floor(result.points.length / 2);
console.log(result.points.slice(mid, mid + 2));
