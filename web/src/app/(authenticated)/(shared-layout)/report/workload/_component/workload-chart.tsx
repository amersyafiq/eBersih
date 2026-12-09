"use client";

import React, { useMemo, useState } from "react";
import {
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    ReferenceLine,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";
import { Card } from "@/src/components/tailgrids/core/card";
import { Select, SelectContent, SelectIndicator, SelectItem, SelectTrigger, SelectValue } from "@/src/components/tailgrids/core/select";
import { WorkloadReportResponse } from "@/src/services/api/report/types";
// Import Card, Select, SelectTrigger, SelectValue, SelectIndicator, SelectContent, SelectItem

export default function WorkloadDistributionChart({
    result,
    selectedPool,
    onSelectPool,
}: {
    result: WorkloadReportResponse;
    selectedPool: string;
    onSelectPool: (pool: string) => void;
}) {
    const [chartZone, setChartZone] = useState<string>("ALL");
    const poolKeys = Object.keys(result.Capacity.Breakdown);

    const { chartData, shiftLimit, poolMean } = useMemo(() => {
        const filtered = result.Cleaners.filter((c) => {
            const matchesPool =
                selectedPool === "ALL" || `Shift ${c.Shift} - ${c.Category}` === selectedPool;
            const matchesZone =
                chartZone === "ALL" || String(c.ZoneID) === chartZone;
            return matchesPool && matchesZone;
        });

        const data = filtered.map((c) => {
            const poolKey = `Shift ${c.Shift} - ${c.Category}`;
            const cap =
                c.ShiftMins ??
                result.Capacity.Breakdown[poolKey]?.ShiftMins ??
                (c.Shift === "2a" ? 300 : 480);

            return {
                shortName: c.FullName.split(" ").slice(0, 2).join(" "),
                fullName: c.FullName,
                zoneCode: c.ZoneCode,
                duration: c.TotalAssignedDuration,
                shiftLimit: cap,
                pool: poolKey,
                jobsCount: c.AssignedJobs.length,
                floorsCount: c.AssignedFloors.length,
            };
        });

        const mean =
            data.length > 0
                ? Number(
                    (data.reduce((acc, d) => acc + d.duration, 0) / data.length).toFixed(1)
                )
                : 0;

        const limit =
            selectedPool !== "ALL"
                ? result.Capacity.Breakdown[selectedPool]?.ShiftMins ?? 480
                : 480;

        return { chartData: data, shiftLimit: limit, poolMean: mean };
    }, [result, selectedPool, chartZone]);

    return (
        <Card className="h-full">
            <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                    <h3 className="text-base font-semibold text-text-primary">
                        Workload Distribution vs. Shift Capacity & Mean
                    </h3>
                    <p className="text-xs text-text-tertiary">
                        Schedule Date: {result.ScheduleDate} • Assigned minutes per cleaner
                        compared to shift limit ({shiftLimit}m) and mean ({poolMean}m).
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {/* Quick Zone Filter (shown when multiple zones are loaded) */}
                    {result.Zones.length > 1 && (
                        <Select
                            value={chartZone}
                            onChange={(key) => setChartZone(String(key))}
                            placeholder="All Zones"
                            aria-label="Chart Zone"
                            className="w-44"
                        >
                            <SelectTrigger>
                                <SelectValue />
                                <SelectIndicator />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem id="ALL">All Zones</SelectItem>
                                {result.Zones.map((z) => (
                                    <SelectItem id={String(z.zoneID)} key={z.zoneID}>
                                        {z.zoneCode}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    )}

                    {/* Pool Filter Select */}
                    <Select
                        value={selectedPool}
                        onChange={(key) => onSelectPool(String(key))}
                        placeholder="Select a Pool"
                        aria-label="Pool"
                        className="w-50"
                    >
                        <SelectTrigger>
                            <SelectValue />
                            <SelectIndicator />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem id="ALL">All Pools</SelectItem>
                            {poolKeys.map((pool) => (
                                <SelectItem id={pool} key={pool}>
                                    {pool}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
            </div>

            <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                        data={chartData}
                        margin={{ top: 20, right: 20, left: 0, bottom: 20 }}
                    >
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                        <XAxis
                            dataKey="shortName"
                            tick={{ fontSize: 11, fill: "#6B7280" }}
                            interval={0}
                            angle={-15}
                            textAnchor="end"
                        />
                        <YAxis
                            tick={{ fontSize: 12, fill: "#6B7280" }}
                            domain={[
                                0,
                                Math.max(
                                    shiftLimit + 40,
                                    ...chartData.map((d) => d.duration + 30)
                                ),
                            ]}
                            unit="m"
                        />
                        <Tooltip
                            formatter={(val: number) => [`${val} mins`, "Assigned Workload"]}
                            labelFormatter={(_, payload) => {
                                const item = payload?.[0]?.payload;
                                return item
                                    ? `${item.fullName} [${item.zoneCode}] (${item.pool}): ${item.jobsCount} jobs, ${item.floorsCount} floors`
                                    : "";
                            }}
                            contentStyle={{ borderRadius: "8px", fontSize: "12px" }}
                        />

                        {/* Shift Capacity Reference Line */}
                        <ReferenceLine
                            y={shiftLimit}
                            stroke="#EF4444"
                            strokeDasharray="6 4"
                            strokeWidth={1}
                            label={{
                                value: `Shift Cap (${shiftLimit}m)`,
                                position: "insideTopRight",
                                fill: "#DC2626",
                                fontSize: 11,
                                fontWeight: 400,
                            }}
                        />

                        {/* Pool Mean Reference Line */}
                        {poolMean > 0 && (
                            <ReferenceLine
                                y={poolMean}
                                stroke="#10B981"
                                strokeDasharray="4 4"
                                strokeWidth={1}
                                label={{
                                    value: `Mean (${poolMean}m)`,
                                    position: "insideBottomRight",
                                    fill: "#059669",
                                    fontSize: 11,
                                    fontWeight: 400,
                                }}
                            />
                        )}

                        <Bar
                            dataKey="duration"
                            name="Assigned Duration (mins)"
                            radius={[6, 6, 0, 0]}
                            maxBarSize={48}
                        >
                            {chartData.map((entry, idx) => (
                                <Cell
                                    key={`cell-${idx}`}
                                    fill={
                                        entry.duration > entry.shiftLimit
                                            ? "#EF4444"
                                            : "#5750F1"
                                    }
                                />
                            ))}
                        </Bar>
                    </BarChart>
                </ResponsiveContainer>
            </div>
        </Card>
    );
}
