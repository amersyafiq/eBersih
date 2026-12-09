"use client";

import { SearchIcon } from "@/src/components/common/header/icons";
import { Button } from "@/src/components/tailgrids/core/button";
import { Card, CardHeader, CardTitle } from "@/src/components/tailgrids/core/card";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/src/components/tailgrids/core/input-group";
import { GAPerformanceReportResponse } from "@/src/services/api/report/types";
import React, { useMemo, useState } from "react";
import { DownloadIcon } from "../../../facility/icons";
import { TableBody, TableCell, TableHead, TableHeader, TableRoot, TableRow } from "@/src/components/tailgrids/core/table";

export default function GAPerformanceTable({
    result,
    chartZone,
}: {
    result: GAPerformanceReportResponse;
    chartZone: string;
}) {
    const [searchQuery, setSearchQuery] = useState("");

    const filteredZones = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return result.ZonePerformances.filter((z) => {
            const matchesZone = chartZone === "ALL" || String(z.ZoneID) === chartZone;
            const matchesSearch =
                !q ||
                z.ZoneCode.toLowerCase().includes(q) ||
                z.ZoneName.toLowerCase().includes(q);
            return matchesZone && matchesSearch;
        });
    }, [result.ZonePerformances, chartZone, searchQuery]);

    const handleDownloadCSV = () => {
        const headers = [
            "Zone Code",
            "Zone Name",
            "Total Cleaners",
            "Best Fitness",
            "Best Generation",
            "Total Generations",
            "Restarts",
            "Execution Time (s)",
            "Balance Penalty",
            "Travel Penalty",
            "Idle Penalty",
            "Hard Penalty",
        ];
        const csvRows = [
            headers.join(","),
            ...filteredZones.map((z) =>
                [
                    z.ZoneCode,
                    `"${z.ZoneName}"`,
                    z.TotalCleaners,
                    z.BestFitness,
                    z.BestGeneration,
                    z.TotalGenerations,
                    z.RestartCount,
                    z.ExecutionSeconds,
                    z.Penalties.balance,
                    z.Penalties.travel,
                    z.Penalties.idle,
                    z.Penalties.hard,
                ].join(",")
            ),
        ];
        const blob = new Blob([csvRows.join("\n")], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `ga-performance-report-${result.ScheduleDate}.csv`;
        link.click();
        URL.revokeObjectURL(url);
    };

    return (
        <Card>
            {/* Header */}
            <CardHeader className="mb-6">
                <CardTitle>
                    <h3 className="text-base font-semibold text-text-primary">
                        Zone GA Performance Summary ({filteredZones.length} Zones)
                    </h3>
                    <p className="text-xs text-text-tertiary">
                        Per-zone convergence metrics, execution duration, and objective function
                        penalty breakdown.
                    </p>
                </CardTitle>

                <div className="flex items-center gap-1.5">
                    <InputGroup className="py-1.5">
                        <InputGroupAddon align="inline-start" className="pr-0 text-icon-tertiary">
                            <SearchIcon className="size-4" />
                        </InputGroupAddon>
                        <InputGroupInput
                            placeholder="Search zone"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="py-0 pl-2 text-sm"
                        />
                    </InputGroup>

                    <Button
                        appearance="outline"
                        className="h-8 w-8 p-1.5 text-icon-tertiary"
                        onPress={handleDownloadCSV}
                        aria-label="Download CSV"
                    >
                        <DownloadIcon />
                    </Button>
                </div>
            </CardHeader>

            {/* Table */}
            <div className="overflow-x-auto">
                <TableRoot className="w-full min-w-220 rounded-none border-none">
                    <TableHeader>
                        <TableRow className="[&_th]:border-t">
                            <TableHead className="px-6 py-2.5 text-xs leading-4 font-semibold text-text-secondary">
                                Zone Name
                            </TableHead>
                            <TableHead className="px-5 py-2.5 text-xs leading-4 font-semibold whitespace-nowrap text-text-secondary">
                                Total Cleaners
                            </TableHead>
                            <TableHead className="px-5 py-2.5 text-xs leading-4 font-semibold whitespace-nowrap text-text-secondary">
                                Best Fitness
                            </TableHead>
                            <TableHead className="px-5 py-2.5 text-xs leading-4 font-semibold whitespace-nowrap text-text-secondary">
                                Best / Total Gen
                            </TableHead>
                            <TableHead className="px-5 py-2.5 text-xs leading-4 font-semibold whitespace-nowrap text-text-secondary">
                                Execution Time
                            </TableHead>
                            <TableHead className="px-6 py-2.5 text-xs leading-4 font-semibold whitespace-nowrap text-text-secondary">
                                Penalty (Balance / Travel / Idle / Hard)
                            </TableHead>
                        </TableRow>
                    </TableHeader>

                    <TableBody>
                        {filteredZones.map((zone) => (
                            <TableRow key={zone.ScheduleID} className="[&_td]:border-none">
                                <TableCell className="px-6 py-3.5 text-sm leading-5 font-medium whitespace-nowrap text-text-primary">
                                    <div>{zone.ZoneName}</div>
                                    <div className="text-xs font-normal text-text-tertiary">
                                        {zone.ZoneCode}
                                    </div>
                                </TableCell>

                                <TableCell className="px-5 py-3.5 text-sm leading-5 font-medium whitespace-nowrap text-text-primary">
                                    {zone.TotalCleaners}
                                </TableCell>

                                <TableCell className="px-5 py-3.5 text-sm leading-5 font-semibold whitespace-nowrap text-text-primary">
                                    {zone.BestFitness.toFixed(4)}
                                </TableCell>

                                <TableCell className="px-5 py-3.5 text-sm leading-5 whitespace-nowrap text-text-primary">
                                    <span className="font-medium">
                                        {zone.BestGeneration} / {zone.TotalGenerations}
                                    </span>
                                    {zone.RestartCount > 0 && (
                                        <span className="ml-2 rounded bg-orange-50 px-1.5 py-0.5 text-[11px] font-medium text-orange-700 ring-1 ring-orange-200">
                                            {zone.RestartCount} restarts
                                        </span>
                                    )}
                                </TableCell>

                                <TableCell className="px-5 py-3.5 text-sm leading-5 font-medium whitespace-nowrap text-text-primary">
                                    {zone.ExecutionSeconds.toFixed(2)}s
                                </TableCell>

                                <TableCell className="px-6 py-3.5 text-xs leading-5 whitespace-nowrap">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="rounded bg-indigo-50 px-2 py-0.5 font-medium text-indigo-700 ring-1 ring-indigo-200">
                                            Bal: {zone.Penalties.balance.toFixed(2)}
                                        </span>
                                        <span className="rounded bg-sky-50 px-2 py-0.5 font-medium text-sky-700 ring-1 ring-sky-200">
                                            Trv: {zone.Penalties.travel.toFixed(2)}
                                        </span>
                                        <span
                                            className={`rounded px-2 py-0.5 font-medium ring-1 ${zone.Penalties.idle > 0
                                                    ? "bg-amber-50 text-amber-700 ring-amber-200"
                                                    : "bg-gray-50 text-gray-600 ring-gray-200"
                                                }`}
                                        >
                                            Idl: {zone.Penalties.idle.toFixed(2)}
                                        </span>
                                        <span
                                            className={`rounded px-2 py-0.5 font-medium ring-1 ${zone.Penalties.hard > 0
                                                    ? "bg-red-50 text-red-700 ring-red-200"
                                                    : "bg-emerald-50 text-emerald-700 ring-emerald-200"
                                                }`}
                                        >
                                            Hrd: {zone.Penalties.hard.toFixed(2)}
                                        </span>
                                    </div>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </TableRoot>
            </div>
        </Card>
    );
}