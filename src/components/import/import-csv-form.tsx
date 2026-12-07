"use client";

import { useActionState, useState, type ChangeEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  importCarScannerCsv,
  type ImportCsvState,
} from "@/app/(app)/import/actions";

type VehicleOption = {
  id: string;
  label: string;
};

type Props = {
  vehicles: VehicleOption[];
  initialVehicleId?: string;
};

const initialState: ImportCsvState = {};
const MAX_CSV_BYTES = 10 * 1024 * 1024;

export function ImportCsvForm({ vehicles, initialVehicleId }: Props) {
  const [state, formAction, pending] = useActionState(
    importCarScannerCsv,
    initialState,
  );
  const [fileError, setFileError] = useState<string | null>(null);
  const [vehicleId, setVehicleId] = useState(initialVehicleId ?? "");

  function onFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) {
      setFileError(null);
      return;
    }
    if (!file.name.toLowerCase().endsWith(".csv")) {
      setFileError("Tylko pliki .csv");
      e.target.value = "";
      return;
    }
    if (file.size > MAX_CSV_BYTES) {
      setFileError("Plik za duży (max 10 MB)");
      e.target.value = "";
      return;
    }
    setFileError(null);
  }

  if (vehicles.length === 0) {
    return (
      <Card className="mx-auto w-full max-w-lg">
        <CardHeader>
          <CardTitle>Brak pojazdów</CardTitle>
          <CardDescription>
            Najpierw dodaj auto w garażu — import zawsze trafia do konkretnego
            pojazdu.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card className="mx-auto w-full max-w-lg">
      <CardHeader>
        <CardTitle>Import CSV</CardTitle>
        <CardDescription>
          Car Scanner: plik SECONDS;PID;VALUE;UNITS — sesja + telemetria +
          przebieg.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form id="import-csv-form" action={formAction} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="vehicleId">Pojazd</Label>
            <select
              id="vehicleId"
              name="vehicleId"
              required
              value={vehicleId}
              onChange={(e) => setVehicleId(e.target.value)}
              className="flex h-8 w-full rounded-2xl border border-transparent bg-input/50 px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30"
            >
              <option value="" disabled>
                Wybierz pojazd
              </option>
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="csvFile">Plik CSV</Label>
            <Input
              id="csvFile"
              name="csvFile"
              type="file"
              accept=".csv,text/csv"
              required
              onChange={onFileChange}
            />
            {fileError ? (
              <p className="text-sm text-destructive">{fileError}</p>
            ) : (
              <p className="text-xs text-muted-foreground">Max 10 MB</p>
            )}
          </div>

          {state.error ? (
            <p className="text-sm text-destructive">{state.error}</p>
          ) : null}
        </form>
      </CardContent>

      <CardFooter className="justify-end gap-2">
        <Button
          type="submit"
          form="import-csv-form"
          disabled={pending || Boolean(fileError)}
        >
          {pending ? "Importuję…" : "Importuj"}
        </Button>
      </CardFooter>
    </Card>
  );
}
