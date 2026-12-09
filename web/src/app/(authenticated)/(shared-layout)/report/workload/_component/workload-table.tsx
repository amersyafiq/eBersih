"use client";

import React, { useMemo, useState } from "react";
import { Card, CardHeader, CardTitle } from "@/src/components/tailgrids/core/card";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/src/components/tailgrids/core/input-group";
import { SearchIcon } from "@/src/components/common/header/icons";
import { Button } from "@/src/components/tailgrids/core/button";
import { TableBody, TableCell, TableHead, TableHeader, TableRoot, TableRow } from "@/src/components/tailgrids/core/table";
import { Progress } from "@/src/components/tailgrids/core/progress";
import { WorkloadReportResponse } from "@/src/services/api/report/types";
import { DownloadIcon } from "../../../facility/icons";
import { Badge } from "@/src/components/tailgrids/core/badge";

export default function CleanerAssignmentsTable({
    result,
    selectedPool,
    expandedCleanerId,
    onToggleExpand,
}: {
    result: WorkloadReportResponse;
    selectedPool: string;
    expandedCleanerId: number | null;
    onToggleExpand: (id: number) => void;
}) {
    const [searchQuery, setSearchQuery] = useState("");

    const filteredCleaners = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return result.Cleaners.filter((c) => {
            const matchesPool =
                selectedPool === "ALL" || `Shift ${c.Shift} - ${c.Category}` === selectedPool;
            const matchesSearch =
                !q ||
                c.FullName.toLowerCase().includes(q) ||
                c.Category.toLowerCase().includes(q) ||
                c.ZoneCode.toLowerCase().includes(q);
            return matchesPool && matchesSearch;
        });
    }, [result.Cleaners, selectedPool, searchQuery]);

    const handleDownloadCSV = () => {
        const headers = [
            "Cleaner Name",
            "Zone",
            "Category",
            "Shift",
            "Shift Capacity (m)",
            "Assigned Duration (m)",
            "Floors",
            "Jobs",
        ];
        const csvRows = [
            headers.join(","),
            ...filteredCleaners.map((c) =>
                [
                    `"${c.FullName}"`,
                    c.ZoneCode,
                    `"${c.Category}"`,
                    `Shift ${c.Shift}`,
                    c.ShiftMins,
                    c.TotalAssignedDuration,
                    c.AssignedFloors.length,
                    c.AssignedJobs.length,
                ].join(",")
            ),
        ];
        const blob = new Blob([csvRows.join("\n")], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `workload-report-${result.ScheduleDate}.csv`;
        link.click();
        URL.revokeObjectURL(url);
    };

    return (
        <Card>
            {/* Header */}
            <CardHeader className="mb-6">
                <CardTitle>
                    <h3 className="text-base font-semibold text-text-primary">
                        Cleaner Schedule Assignments ({filteredCleaners.length} Cleaners)
                    </h3>
                    <p className="text-xs text-text-tertiary">
                        Click a row to inspect assigned floor IDs and individual space jobs.
                    </p>
                </CardTitle>

                <div className="flex items-center gap-1.5">
                    <InputGroup className="py-1.5">
                        <InputGroupAddon align="inline-start" className="pr-0 text-icon-tertiary">
                            <SearchIcon className="size-4" />
                        </InputGroupAddon>
                        <InputGroupInput
                            placeholder="Search cleaner or zone"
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
                <TableRoot className="w-full min-w-200 rounded-none border-none">
                    <TableHeader>
                        <TableRow className="[&_th]:border-t">
                            <TableHead className="px-6 py-2.5 text-xs leading-4 font-semibold text-text-secondary">
                                Cleaner Name
                            </TableHead>
                            <TableHead className="w-10 px-6 py-2.5 text-xs leading-4 font-semibold whitespace-nowrap text-text-secondary">
                                Zone
                            </TableHead>
                            <TableHead className="w-10 px-6 py-2.5 text-xs leading-4 font-semibold whitespace-nowrap text-text-secondary">
                                Category
                            </TableHead>
                            <TableHead className="w-10 px-6 py-2.5 text-xs leading-4 font-semibold text-text-secondary">
                                Shift & Capacity
                            </TableHead>
                            <TableHead className="w-70 px-6 py-2.5 text-xs leading-4 font-semibold text-text-secondary">
                                Workload
                            </TableHead>
                            <TableHead className="px-5 py-2.5 text-xs leading-4 font-semibold text-text-secondary">
                                Floors
                            </TableHead>
                            <TableHead className="px-5 py-2.5 text-xs leading-4 font-semibold text-text-secondary">
                                Jobs
                            </TableHead>
                        </TableRow>
                    </TableHeader>

                    <TableBody>
                        {filteredCleaners.map((cleaner) => {
                            const shiftCap = cleaner.ShiftMins || (cleaner.Shift === "2a" ? 300 : 480);
                            const pct = Math.min(
                                Math.round((cleaner.TotalAssignedDuration / shiftCap) * 100),
                                100
                            );
                            const isExpanded = expandedCleanerId === cleaner.CleanerID;

                            return (
                                <React.Fragment key={cleaner.CleanerID}>
                                    <TableRow
                                        onClick={() => onToggleExpand(cleaner.CleanerID)}
                                        className="cursor-pointer [&_td]:border-none"
                                    >
                                        <TableCell className="px-6 py-3.5 text-sm leading-5 font-medium whitespace-nowrap text-text-primary">
                                            {cleaner.FullName}
                                        </TableCell>
                                        <TableCell className="px-6 py-3.5 text-sm leading-5 whitespace-nowrap text-text-secondary">
                                            {cleaner.ZoneCode}
                                        </TableCell>
                                        <TableCell className="px-6 py-3.5 text-sm leading-5 whitespace-nowrap text-text-secondary">
                                            {cleaner.Category}
                                        </TableCell>
                                        <TableCell className="px-6 py-3.5 text-sm leading-5 font-medium whitespace-nowrap text-text-primary">
                                            Shift {cleaner.Shift} ({shiftCap}m)
                                        </TableCell>
                                        <TableCell className="px-6 py-3.5 text-sm leading-5 font-medium whitespace-nowrap text-text-primary">
                                            <Progress progress={pct} withLabel />
                                            <span className="text-xs font-medium text-text-primary">
                                                {cleaner.TotalAssignedDuration}m
                                            </span>
                                        </TableCell>
                                        <TableCell className="px-6 py-3.5 text-sm leading-5 font-medium whitespace-nowrap text-text-primary">
                                            {cleaner.AssignedFloors.length}
                                        </TableCell>
                                        <TableCell className="px-6 py-3.5 text-sm leading-5 font-medium whitespace-nowrap text-text-primary">
                                            {cleaner.AssignedJobs.length}
                                        </TableCell>
                                    </TableRow>

                                    {isExpanded && (
                                        <TableRow>
                                            <TableCell colSpan={7} className="px-6 py-4">
                                                <div className="space-y-3">
                                                    <div>
                                                        <p className="text-xs font-semibold text-text-secondary">
                                                            Assigned Floor IDs ({cleaner.AssignedFloors.length}):
                                                        </p>
                                                        <div className="mt-1 flex flex-wrap gap-1.5">
                                                            {cleaner.AssignedFloors.map((floorId) => (
                                                                <Badge key={floorId}>
                                                                    Floor #{floorId}
                                                                </Badge>
                                                            ))}
                                                        </div>
                                                    </div>

                                                    <div>
                                                        <p className="text-xs font-semibold text-text-secondary">
                                                            Assigned Jobs ({cleaner.AssignedJobs.length}):
                                                        </p>
                                                        <div className="mt-1 grid max-h-48 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
                                                            {cleaner.AssignedJobs.map((job, idx) => (
                                                                <div
                                                                    key={idx}
                                                                    className="rounded border border-card-border bg-card-background px-2.5 py-1.5 text-xs text-text-secondary"
                                                                >
                                                                    {job}
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    )}
                                </React.Fragment>
                            );
                        })}
                    </TableBody>
                </TableRoot>
            </div>
        </Card>
    );
}