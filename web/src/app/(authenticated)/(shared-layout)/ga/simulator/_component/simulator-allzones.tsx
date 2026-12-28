import { Card } from "@/src/components/tailgrids/core/card";
import { GARunAllResponse, GARunResponse } from "@/src/services/api/simulator/types";
import StatCard from "./simulator-statcard";
import ZoneResult from "./simulator-zoneresult";

export default function AllZonesResult({ result, zoneName }: { result: GARunAllResponse; zoneName: (id: number) => string }) {
    const done = result.Results.filter((r): r is GARunResponse => r.Success);
    const failed = result.Results.length - done.length;
    const violations = done.reduce((n, r) => n + r.Violations, 0);
    const average = done.length ? (done.reduce((n, r) => n + r.Fitness, 0) / done.length).toFixed(4) : "—";
    const seconds = done.reduce((n, r) => n + r.ExecutionSeconds, 0).toFixed(2);

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard title="Zones Completed" value={`${done.length} / ${result.Results.length}`} subtext="Zones with a schedule"
                    badge={failed ? { label: `${failed} Failed`, tone: "error" } : { label: "All Succeeded", tone: "success" }} />
                <StatCard title="Average Fitness" value={average} subtext="Lower is better" badge={{ label: `${done.length} zones`, tone: "primary" }} />
                <StatCard title="Total Violations" value={String(violations)} subtext="Across completed zones"
                    badge={{ label: violations ? "Check zones" : "Clean", tone: violations ? "error" : "success" }} />
                <StatCard title="Compute Time" value={`${seconds}s`} subtext="Sum of zone run times" badge={{ label: `${result.MaxWorker} workers`, tone: "primary" }} />
            </div>

            <Card className="overflow-x-auto">
                <table className="w-full text-left text-sm whitespace-nowrap text-text-primary">
                    <thead className="text-xs text-text-tertiary">
                        <tr>{["Zone", "Status", "Fitness", "Best Gen", "Restarts", "Utilization", "Violations", "Unassigned", "Time"].map((h) => <th key={h} className="p-2 font-medium">{h}</th>)}</tr>
                    </thead>
                    <tbody>
                        {result.Results.map((r) => (
                            <tr key={r.ZoneID} className="border-t border-card-border">
                                <td className="p-2">{r.Success ? <a href={`#zone-${r.ZoneID}`} className="underline">{zoneName(r.ZoneID)}</a> : zoneName(r.ZoneID)}</td>
                                {r.Success ? (
                                    [<span key="ok" className="text-green-600">Success</span>, r.Fitness.toFixed(4), r.BestGeneration, r.RestartCount,
                                        `${(r.Capacity.Overall.UtilizationRatio * 100).toFixed(1)}%`, r.Violations, r.UnassignedJobs.length, `${r.ExecutionSeconds.toFixed(2)}s`,
                                    ].map((value, i) => <td key={i} className="p-2">{value}</td>)
                                ) : (
                                    <td colSpan={8} className="p-2 whitespace-normal text-red-600">{r.Error}</td>
                                )}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </Card>

            {done.map((r) => (
                <section key={`${r.ZoneID}-${r.Time}`} id={`zone-${r.ZoneID}`} className="space-y-4">
                    <h2 className="text-lg font-semibold text-text-primary">{zoneName(r.ZoneID)}</h2>
                    <ZoneResult result={r} />
                </section>
            ))}
        </div>
    );
}
