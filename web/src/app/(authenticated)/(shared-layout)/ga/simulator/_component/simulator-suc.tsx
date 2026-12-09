import { Card } from "@/src/components/tailgrids/core/card";
import { GARunResponse } from "@/src/services/api/simulator/types";
import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export default function ShiftUtilizationChart({ result }: { result: GARunResponse }) {
    const breakdownData = useMemo(
        () =>
            Object.entries(result.Capacity.Breakdown).map(([poolName, stats]) => ({
                poolName,
                utilizationPct: Number((stats.UtilizationRatio * 100).toFixed(1)),
                ...stats,
            })),
        [result.Capacity.Breakdown]
    );

    return (
        <Card>
            <div>
                <h3 className="text-base font-semibold text-text-primary">
                    Shift & Pool Utilization
                </h3>
                <p className="text-xs text-text-tertiary">
                    Pre-run capacity usage per (Shift, Category) pool against 100% limit.
                </p>

                <div className="mt-4 h-50 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                            data={breakdownData}
                            layout="vertical"
                            margin={{ top: 5, right: 25, left: 10, bottom: 5 }}
                        >
                            <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E5E7EB" />
                            <XAxis type="number" domain={[0, 110]} unit="%" tick={{ fontSize: 11 }} />
                            <YAxis
                                type="category"
                                dataKey="poolName"
                                width={135}
                                tick={{ fontSize: 11, fill: "#374151" }}
                            />
                            <Tooltip
                                formatter={(val: number) => [`${val}%`, "Utilization"]}
                                contentStyle={{ borderRadius: "8px", fontSize: "12px" }}
                            />
                            <ReferenceLine x={100} stroke="#EF4444" strokeDasharray="4 4" />
                            <Bar dataKey="utilizationPct" radius={[0, 6, 6, 0]} barSize={22}>
                                {breakdownData.map((entry, idx) => (
                                    <Cell
                                        key={`util-${idx}`}
                                        fill={
                                            !entry.Feasible
                                                ? "#EF4444"
                                                : entry.utilizationPct >= 85
                                                    ? "#F59E0B"
                                                    : "#5750F1"
                                        }
                                    />
                                ))}
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>

            {/* Compact Pool Summary List */}
            <div className="mt-2 space-y-2 pt-3">
                {breakdownData.map((pool) => (
                    <Card
                        key={pool.poolName}
                        className="flex items-center justify-between px-3 py-2 text-xs"
                    >
                        <div>
                            <p className="font-medium text-text-primary">{pool.poolName}</p>
                            <p className="text-[11px] text-text-tertiary">
                                {pool.Cleaners} cleaner(s) - {pool.TotalTaskDuration} / {pool.TotalCapacity} mins
                            </p>
                        </div>
                        <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${pool.Feasible
                                    ? "bg-emerald-100 text-emerald-700"
                                    : "bg-red-100 text-red-700"
                                }`}
                        >
                            {pool.Feasible ? `${pool.utilizationPct}%` : "OVERLOADED"}
                        </span>
                    </Card>
                ))}
            </div>
        </Card>
    );
}
