import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import {
  diagnosticSessions,
  vehicleBrands,
  vehicleModels,
  vehicles,
} from "@/db/schema";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

export const instant = false;

type Props = {
  params: Promise<{ id: string }>;
};

export default async function VehicleSessionsPage({ params }: Props) {
  const { id } = await params;

  const authSession = await auth.api.getSession({
    headers: await headers(),
  });

  if (!authSession) {
    redirect("/login");
  }

  const [vehicle] = await db
    .select({
      id: vehicles.id,
      brandName: vehicleBrands.name,
      modelName: vehicleModels.name,
    })
    .from(vehicles)
    .innerJoin(vehicleModels, eq(vehicles.modelId, vehicleModels.id))
    .innerJoin(vehicleBrands, eq(vehicleModels.brandId, vehicleBrands.id))
    .where(and(eq(vehicles.id, id), eq(vehicles.userId, authSession.user.id)))
    .limit(1);

  if (!vehicle) {
    notFound();
  }

  const rows = await db
    .select({
      id: diagnosticSessions.id,
      filename: diagnosticSessions.filename,
      sessionStart: diagnosticSessions.sessionStart,
      distanceKm: diagnosticSessions.distanceKm,
      durationSeconds: diagnosticSessions.durationSeconds,
      maxSpeedKmh: diagnosticSessions.maxSpeedKmh,
    })
    .from(diagnosticSessions)
    .where(eq(diagnosticSessions.vehicleId, id))
    .orderBy(desc(diagnosticSessions.sessionStart));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Trasy · {vehicle.brandName} {vehicle.modelName}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Sesje z importu CSV dla tego pojazdu.
          </p>
        </div>
        <Link
          href={`/import?vehicleId=${id}`}
          className={cn(buttonVariants({ variant: "default" }))}
        >
          Import CSV
        </Link>
      </div>

      {rows.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Brak tras</CardTitle>
            <CardDescription>
              Zaimportuj log Car Scanner, żeby zobaczyć sesje.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href={`/import?vehicleId=${id}`}
              className={cn(buttonVariants())}
            >
              Importuj CSV
            </Link>
          </CardContent>
        </Card>
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((r) => {
            const mins = Math.round(r.durationSeconds / 60);
            return (
              <li key={r.id}>
                <Link
                  href={`/sessions/${r.id}`}
                  className="flex flex-col gap-1 rounded-xl border bg-card px-4 py-3 shadow-xs transition-colors hover:bg-accent/40 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-medium">{r.filename}</p>
                    <p className="text-xs text-muted-foreground">
                      {r.sessionStart.toLocaleString("pl-PL")}
                    </p>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {r.distanceKm ?? "—"} km · {mins} min · max{" "}
                    {r.maxSpeedKmh ?? "—"} km/h
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <Link
        href={`/vehicles/${id}`}
        className="text-sm text-muted-foreground underline-offset-4 hover:underline"
      >
        ← Wróć do pojazdu
      </Link>
    </div>
  );
}
