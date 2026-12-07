import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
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

export default async function SessionsPage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    redirect("/login");
  }

  const rows = await db
    .select({
      id: diagnosticSessions.id,
      filename: diagnosticSessions.filename,
      sessionStart: diagnosticSessions.sessionStart,
      distanceKm: diagnosticSessions.distanceKm,
      durationSeconds: diagnosticSessions.durationSeconds,
      maxSpeedKmh: diagnosticSessions.maxSpeedKmh,
      brandName: vehicleBrands.name,
      modelName: vehicleModels.name,
    })
    .from(diagnosticSessions)
    .innerJoin(vehicles, eq(diagnosticSessions.vehicleId, vehicles.id))
    .innerJoin(vehicleModels, eq(vehicles.modelId, vehicleModels.id))
    .innerJoin(vehicleBrands, eq(vehicleModels.brandId, vehicleBrands.id))
    .where(eq(vehicles.userId, session.user.id))
    .orderBy(desc(diagnosticSessions.sessionStart));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Trasy</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Sesje diagnostyczne z importu CSV.
          </p>
        </div>
        <Link
          href="/import"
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
              Wgraj pierwszy log Car Scanner, żeby zobaczyć sesję tutaj.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/import" className={cn(buttonVariants())}>
              Przejdź do importu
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
                  className="flex flex-col gap-1 rounded-xl border bg-card px-4 py-3 text-card-foreground shadow-xs transition-colors hover:bg-accent/40 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-medium">
                      {r.brandName} {r.modelName}
                    </p>
                    <p className="text-xs text-muted-foreground">{r.filename}</p>
                  </div>
                  <div className="text-sm text-muted-foreground sm:text-right">
                    <p>
                      {r.sessionStart.toLocaleString("pl-PL")} · {mins} min
                    </p>
                    <p>
                      {r.distanceKm ?? "—"} km · max{" "}
                      {r.maxSpeedKmh ?? "—"} km/h
                    </p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
