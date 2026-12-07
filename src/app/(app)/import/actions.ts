"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { parseCarScannerCsv } from "@/lib/import/parse-car-scanner-csv";
import { persistParsedSession } from "@/lib/import/persist-parsed-session";

const MAX_CSV_BYTES = 10 * 1024 * 1024;

const importSchema = z.object({
  vehicleId: z.string().uuid("Wybierz pojazd"),
});

export type ImportCsvState = {
  error?: string;
};

export async function importCarScannerCsv(
  _prev: ImportCsvState,
  formData: FormData,
): Promise<ImportCsvState> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    return { error: "Brak sesji — zaloguj się ponownie" };
  }

  const parsedFields = importSchema.safeParse({
    vehicleId: formData.get("vehicleId"),
  });

  if (!parsedFields.success) {
    return { error: parsedFields.error.issues[0]?.message ?? "Zły formularz" };
  }

  const rawFile = formData.get("csvFile");
  if (!(rawFile instanceof File) || rawFile.size === 0) {
    return { error: "Wybierz plik CSV" };
  }

  if (!rawFile.name.toLowerCase().endsWith(".csv")) {
    return { error: "Plik musi mieć rozszerzenie .csv" };
  }

  if (rawFile.size > MAX_CSV_BYTES) {
    return { error: "CSV max 10 MB" };
  }

  let parsed;
  try {
    const buffer = Buffer.from(await rawFile.arrayBuffer());
    parsed = await parseCarScannerCsv(buffer);
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    return {
      error: message || "Nie udało się sparsować CSV (format Car Scanner?)",
    };
  }

  if (parsed.stats.rowsMapped === 0) {
    const hdr = parsed.stats.headers.join(", ") || "?";
    const sample =
      parsed.stats.sampleUnknownPids.length > 0
        ? parsed.stats.sampleUnknownPids.join(" · ")
        : "(brak nazw PID w wierszach)";
    return {
      error: `Brak rozpoznanych PID-ów (delimiter='${parsed.stats.delimiter}', nagłówki: ${hdr}). Widziane PID-y: ${sample}`,
    };
  }

  let saved;
  try {
    saved = await persistParsedSession({
      db,
      userId: session.user.id,
      vehicleId: parsedFields.data.vehicleId,
      filename: rawFile.name,
      parsed,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (
      message.includes("diagnostic_sessions_vehicle_filename_uq") ||
      message.includes("unique")
    ) {
      return { error: "Ten plik był już importowany dla tego pojazdu" };
    }
    if (message.includes("nie należy") || message.includes("nie istnieje")) {
      return { error: message };
    }
    return { error: "Zapis sesji nieudany — spróbuj ponownie" };
  }

 
  redirect(`/sessions/${saved.sessionId}`);
}
