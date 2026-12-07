import { connection } from "next/server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import {
  fuelTypes,
  vehicleBrands,
  vehicleModels,
  vehicles,
} from "@/db/schema";
import { ImportCsvForm } from "@/components/import/import-csv-form";

export const instant = false;

type Props = {
  searchParams: Promise<{ vehicleId?: string }>;
};

export default async function ImportPage({ searchParams }: Props) {
  await connection();

  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    redirect("/login");
  }

  const { vehicleId: initialVehicleId } = await searchParams;

  const rows = await db
    .select({
      id: vehicles.id,
      productionYear: vehicles.productionYear,
      brandName: vehicleBrands.name,
      modelName: vehicleModels.name,
      fuelNamePl: fuelTypes.namePl,
    })
    .from(vehicles)
    .innerJoin(vehicleModels, eq(vehicles.modelId, vehicleModels.id))
    .innerJoin(vehicleBrands, eq(vehicleModels.brandId, vehicleBrands.id))
    .innerJoin(fuelTypes, eq(vehicles.fuelTypeId, fuelTypes.id))
    .where(eq(vehicles.userId, session.user.id))
    .orderBy(asc(vehicleBrands.name), asc(vehicleModels.name));

  const options = rows.map((r) => ({
    id: r.id,
    label: `${r.brandName} ${r.modelName} (${r.productionYear}) · ${r.fuelNamePl}`,
  }));

  const preselect =
    initialVehicleId && options.some((o) => o.id === initialVehicleId)
      ? initialVehicleId
      : undefined;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Import</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Wgraj log Car Scanner — powstanie sesja diagnostyczna przy wybranym
          aucie.
        </p>
      </div>

      <ImportCsvForm vehicles={options} initialVehicleId={preselect} />
    </div>
  );
}
