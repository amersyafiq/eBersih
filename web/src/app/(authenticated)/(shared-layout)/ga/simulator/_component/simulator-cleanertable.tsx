import { SearchIcon } from "@/src/components/common/header/icons";
import { Button } from "@/src/components/tailgrids/core/button";
import { Card, CardHeader, CardTitle } from "@/src/components/tailgrids/core/card";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/src/components/tailgrids/core/input-group";
import { Progress } from "@/src/components/tailgrids/core/progress";
import { TableBody, TableCell, TableHead, TableHeader, TableRoot, TableRow } from "@/src/components/tailgrids/core/table";
import { GARunResponse } from "@/src/services/api/simulator/types";
import React from "react";
import { DownloadIcon, FilterIcon } from "../../../facility/icons";

export default function CleanerAssignmentsTable({
    result,
    expandedCleanerId,
    onToggleExpand,
}: {
    result: GARunResponse;
    expandedCleanerId: number | null;
    onToggleExpand: (id: number) => void;
}) {
    return (
        <Card>
            {/* Header */}
            <CardHeader className="mb-6">
                <CardTitle>
                    <h3 className="text-base font-semibold text-text-primary">
                        Cleaner Schedule Assignments ({result.Cleaners.length} Cleaners)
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
                        <InputGroupInput placeholder="Search" className="py-0 pl-2 text-sm" />
                    </InputGroup>

                    <Button appearance="outline" className="h-8 w-8 p-1.5 text-icon-tertiary">
                        <FilterIcon />
                    </Button>
                    <Button appearance="outline" className="h-8 w-8 p-1.5 text-icon-tertiary">
                        <DownloadIcon />
                    </Button>
                </div>
            </CardHeader>

            {/* Table */}
            <div>
                <TableRoot className="w-full min-w-200 rounded-none border-none">
                    <TableHeader>
                        <TableRow className="[&_th]:border-t">
                            <TableHead className="px-6 py-2.5 text-xs leading-4 font-semibold text-text-secondary">
                                Cleaner Name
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
                        {result.Cleaners.map((cleaner) => {
                            const shiftCap = cleaner.Shift === "2a" ? 300 : 480;
                            const pct = Math.min(Math.round((cleaner.TotalAssignedDuration / shiftCap) * 100), 100);

                            return (
                                <React.Fragment key={cleaner.CleanerID}>

                                    <TableRow key={cleaner.CleanerID} className="[&_td]:border-none">
                                        <TableCell className="px-6 py-3.5 text-sm leading-5 font-medium whitespace-nowrap text-text-primary">
                                            {cleaner.FullName}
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
                                </React.Fragment>
                            )
                        })}
                    </TableBody>
                </TableRoot>
            </div>
        </Card>

    );
}