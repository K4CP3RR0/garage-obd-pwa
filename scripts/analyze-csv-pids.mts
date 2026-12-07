import { createReadStream, readFileSync } from "fs";
import { parse } from "csv-parse";
import { Readable } from "stream";
import { parseCarScannerCsv } from "../src/lib/import/parse-car-scanner-csv";
import { resolvePid } from "../src/lib/import/pid-map";

const files = process.argv.slice(2);
if (files.length === 0) {
  console.error("Usage: tsx scripts/analyze-csv-pids.mts <file.csv>...");
  process.exit(1);
}

for (const f of files) {
  console.log("\n====", f, "====");
  const head = readFileSync(f, "utf8").slice(0, 250);
  console.log("HEAD:", JSON.stringify(head));

  const result = await parseCarScannerCsv(createReadStream(f));
  console.log("stats:", result.stats);
  console.log("aggregates:", result.aggregates);

  const counts = new Map<string, number>();
  const buf = readFileSync(f);
  const parser = Readable.from([buf]).pipe(
    parse({
      columns: true,
      delimiter: result.stats.delimiter,
      relax_column_count: true,
      skip_empty_lines: true,
      trim: true,
      bom: true,
      relax_quotes: true,
    }),
  );

  for await (const row of parser as AsyncIterable<Record<string, string>>) {
    const entries = Object.entries(row);
    let pid = "";
    for (const [k, v] of entries) {
      if (k.replace(/['"]/g, "").trim().toLowerCase() === "pid") {
        pid = (v ?? "").trim();
        break;
      }
    }
    if (!pid && entries[1]) pid = String(entries[1][1] ?? "").trim();
    if (!pid) continue;
    counts.set(pid, (counts.get(pid) ?? 0) + 1);
  }

  const mapped: { pid: string; c: number }[] = [];
  const unmapped: { pid: string; c: number }[] = [];
  for (const [pid, c] of [...counts.entries()].sort((a, b) => b[1] - a[1])) {
    (resolvePid(pid) ? mapped : unmapped).push({ pid, c });
  }

  console.log(
    `unique=${counts.size} mapped=${mapped.length} unmapped=${unmapped.length}`,
  );
  console.log("MAPPED:");
  for (const x of mapped) console.log(`  + ${x.c}\t${x.pid}`);
  console.log("UNMAPPED:");
  for (const x of unmapped) console.log(`  - ${x.c}\t${x.pid}`);
}
