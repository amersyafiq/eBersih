"use client";

import { Card } from "@/src/components/tailgrids/core/card";
import { Select, SelectContent, SelectIndicator, SelectItem, SelectTrigger, SelectValue } from "@/src/components/tailgrids/core/select";
import { GAPerformanceReportResponse } from "@/src/services/api/report/types";
import React, { useMemo } from "react";
import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, } from "recharts";
// Import Card, Select, SelectTrigger, SelectValue, SelectIndicator, SelectContent, SelectItem

const ZONE_COLORS = [
    "#5750F1",
    "#10B981",
    "#F59E0B",
    "#EF4444",
    "#06B6D4",
    "#8B5CF6",
    "#EC4899",
    "#14B8A6",
    "#F97316",
    "#3B82F6",
];

export default function GAPerformanceChart({
    result,
    chartZone,
    onSelectChartZone,
}: {
    result: GAPerformanceReportResponse;
    chartZone: string;
    onSelectChartZone: (zone: string) => void;
}) {
    const visibleZones = useMemo(() => {
        if (chartZone === "ALL") return result.ZonePerformances;
        return result.ZonePerformances.filter((z) => String(z.ZoneID) === chartZone);
    }, [result.ZonePerformances, chartZone]);

    // Merge all visible zones' FitnessHistory by generation index
    const { chartData, singleZoneRestarts, singleZoneBestGen } = useMemo(() => {
        const genMap = new Map<number, Record<string, number>>();

        visibleZones.forEach((zonePerf) => {
            zonePerf.FitnessHistory.forEach((pt) => {
                if (!genMap.has(pt.generation)) {
                    genMap.set(pt.generation, { generation: pt.generation });
                }
                const row = genMap.get(pt.generation)!;
                row[zonePerf.ZoneCode] = pt.bestFitness;
            });
        });

        const merged = Array.from(genMap.values()).sort(
            (a, b) => a.generation - b.generation
        );

        const isSingle = visibleZones.length === 1;
        const restarts = isSingle
            ? visibleZones[0].FitnessHistory.filter((h) => h.isRestart).map(
                (h) => h.generation
            )
            : [];
        const bestGen = isSingle ? visibleZones[0].BestGeneration : null;

        return {
            chartData: merged,
            singleZoneRestarts: restarts,
            singleZoneBestGen: bestGen,
        };
    }, [visibleZones]);

    return (
        <Card className="h-full">
            <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                    <h3 className="text-base font-semibold text-text-primary">
                        Optimization Performance (Best Fitness by Generation)
                    </h3>
                    <p className="text-xs text-text-tertiary">
                        Schedule Date: {result.ScheduleDate} • Lower fitness indicates better
                        workload equity and spatial compactness across{" "}
                        {visibleZones.length === 1
                            ? `${visibleZones[0].ZoneCode} (${visibleZones[0].ZoneName})`
                            : `${visibleZones.length} zones`}
                        .
                    </p>
                </div>

                {/* Quick Zone Filter (shown when multiple zones are loaded) */}
                {result.ZonePerformances.length > 1 && (
                    <Select
                        value={chartZone}
                        onChange={(key) => onSelectChartZone(String(key))}
                        placeholder="All Zones"
                        aria-label="Chart Zone"
                        className="w-52"
                    >
                        <SelectTrigger>
                            <SelectValue />
                            <SelectIndicator />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem id="ALL">All Zones</SelectItem>
                            {result.ZonePerformances.map((z) => (
                                <SelectItem id={String(z.ZoneID)} key={z.ZoneID}>
                                    {z.ZoneCode} - {z.ZoneName}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                )}
            </div>

            {chartData.length === 0 ? (
                <div className="flex h-80 items-center justify-center text-sm text-text-tertiary">
                    No fitness history recorded for the selected schedule.
                </div>
            ) : (
                <div className="h-80 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <LineChart
                            data={chartData}
                            margin={{ top: 15, right: 20, left: 0, bottom: 10 }}
                        >
                            <CartesianGrid
                                strokeDasharray="3 3"
                                vertical={false}
                                stroke="#E5E7EB"
                            />
                            <XAxis
                                dataKey="generation"
                                tick={{ fontSize: 12, fill: "#6B7280" }}
                                label={{
                                    value: "Generation",
                                    position: "insideBottomRight",
                                    offset: -5,
                                    fontSize: 11,
                                    fill: "#6B7280",
                                }}
                            />
                            <YAxis
                                tick={{ fontSize: 12, fill: "#6B7280" }}
                                domain={["auto", "auto"]}
                            />
                            <Tooltip
                                labelFormatter={(gen) => `Generation ${gen}`}
                                formatter={(val: number, name: string) => [
                                    Number(val).toFixed(4),
                                    name,
                                ]}
                                contentStyle={{ borderRadius: "8px", fontSize: "12px" }}
                            />
                            <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />

                            {/* Single-zone Restart Lines */}
                            {singleZoneRestarts.map((gen, idx) => (
                                <ReferenceLine
                                    key={`restart-${gen}`}
                                    x={gen}
                                    stroke="#F97316"
                                    strokeDasharray="4 4"
                                    strokeWidth={1.2}
                                    label={
                                        idx === 0
                                            ? {
                                                value: "Restart",
                                                position: "top",
                                                fill: "#EA580C",
                                                fontSize: 10,
                                            }
                                            : undefined
                                    }
                                />
                            ))}

                            {/* Single-zone Best Generation Line */}
                            {singleZoneBestGen !== null && (
                                <ReferenceLine
                                    x={singleZoneBestGen}
                                    stroke="#10B981"
                                    strokeDasharray="3 3"
                                    strokeWidth={1.5}
                                    label={{
                                        value: `Best (Gen ${singleZoneBestGen})`,
                                        position: "insideTopRight",
                                        fill: "#059669",
                                        fontSize: 11,
                                    }}
                                />
                            )}

                            {/* One Line per Zone */}
                            {visibleZones.map((zonePerf, idx) => (
                                <Line
                                    key={zonePerf.ZoneID}
                                    type="monotone"
                                    dataKey={zonePerf.ZoneCode}
                                    name={`${zonePerf.ZoneCode} - ${zonePerf.ZoneName}`}
                                    stroke={ZONE_COLORS[idx % ZONE_COLORS.length]}
                                    strokeWidth={2}
                                    dot={false}
                                    connectNulls
                                    activeDot={{ r: 4 }}
                                />
                            ))}
                        </LineChart>
                    </ResponsiveContainer>
                </div>
            )}
        </Card>
    );
}
