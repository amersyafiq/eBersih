"use client";

import React, { useEffect, useState } from "react";
import { Card } from "@/src/components/tailgrids/core/card";
import { Select, SelectContent, SelectIndicator, SelectItem, SelectTrigger, SelectValue } from "@/src/components/tailgrids/core/select";
import { Button } from "@/src/components/tailgrids/core/button";
import { Spinner } from "@/src/components/tailgrids/core/spinner";
import { Form } from "react-aria-components";
import WorkloadDistributionChart from "./_component/workload-chart";
import CleanerAssignmentsTable from "./_component/workload-table";
import { useReportFilters, useWorkloadReport } from "@/src/services/api/report";
// Import your UI components (Card, Form, Button, Spinner, Select, etc.) from your existing paths

export default function WorkloadReportPage() {
    const { data: filters, isLoading: filtersLoading } = useReportFilters();
    const {
        mutate: fetchReport,
        data: result,
        isPending,
        error,
        reset,
    } = useWorkloadReport();

    const [selectedDate, setSelectedDate] = useState<string>(filters?.dates[0] ?? "");
    const [selectedZone, setSelectedZone] = useState<string>("ALL");
    const [selectedPool, setSelectedPool] = useState<string>("ALL");
    const [expandedCleanerId, setExpandedCleanerID] = useState<number | null>(null);
    const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);

    // Live elapsed timer while fetching
    useEffect(() => {
        if (!isPending) return;
        const timer = setInterval(() => {
            setElapsedSeconds((prev) => prev + 1);
        }, 1000);
        return () => {
            clearInterval(timer);
            setElapsedSeconds(0);
        }
    }, [isPending]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedDate) return;

        fetchReport({
            schedule_date: selectedDate,
            zone_id: selectedZone === "ALL" ? null : Number(selectedZone),
        });
    };

    return (
        <div className="mt-6 space-y-5">
            {/* Header Section */}
            <div className="px-2 lg:px-6">
                <h1 className="mb-1 text-[28px] leading-8 font-medium text-text-primary">
                    Workload Distribution Report
                </h1>
                <p className="text-sm leading-5 text-text-tertiary">
                    Analyze cleaner workload balance across zones, shifts, and categories from saved
                    ARGA schedules.
                </p>
            </div>

            <div className="space-y-5 px-2 lg:px-5">
                <Card>
                    <Form onSubmit={handleSubmit}>
                        <div className="mb-4 flex items-center justify-between">
                            <div>
                                <h2 className="font-semibold text-text-primary">
                                    Report Filters
                                </h2>
                            </div>
                            {result && (
                                <button
                                    type="button"
                                    onClick={() => reset()}
                                    className="text-xs font-medium text-gray-500 hover:text-gray-800"
                                >
                                    Clear Results
                                </button>
                            )}
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            {/* Schedule Date Dropdown (from GASchedule) */}
                            <Select
                                label="Schedule Date"
                                value={selectedDate}
                                onChange={(key) => setSelectedDate(String(key))}
                                placeholder={
                                    filtersLoading ? "Loading dates..." : "Select Schedule Date"
                                }
                                isDisabled={filtersLoading || !filters?.dates?.length}
                                aria-label="Schedule Date"
                            >
                                <SelectTrigger>
                                    <SelectValue />
                                    <SelectIndicator />
                                </SelectTrigger>
                                <SelectContent>
                                    {(filters?.dates ?? []).map((d) => (
                                        <SelectItem id={d} key={d}>
                                            {d}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>

                            {/* Zone Filter Dropdown (All Zones by default) */}
                            <Select
                                label="Zone"
                                value={selectedZone}
                                onChange={(key) => setSelectedZone(String(key))}
                                placeholder="All Zones"
                                isDisabled={filtersLoading}
                                aria-label="Zone"
                            >
                                <SelectTrigger>
                                    <SelectValue />
                                    <SelectIndicator />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem id="ALL">All Zones</SelectItem>
                                    {(filters?.zones ?? []).map((z) => (
                                        <SelectItem id={String(z.zoneID)} key={z.zoneID}>
                                            {z.zoneCode} - {z.zoneName}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>

                            {/* Spacer on lg screens so button aligns right */}
                            <div className="hidden lg:block" />

                            {/* Submit Button */}
                            <div className="flex items-end">
                                <Button
                                    type="submit"
                                    isDisabled={isPending || !selectedDate}
                                    className="inline-flex h-10 w-full items-center justify-center gap-2"
                                >
                                    {isPending ? (
                                        <>
                                            <Spinner />
                                            Fetching ({elapsedSeconds}s)...
                                        </>
                                    ) : (
                                        "Load Report"
                                    )}
                                </Button>
                            </div>
                        </div>
                    </Form>
                </Card>

                {error && (
                    <Card className="border-red-200 bg-red-50 text-sm text-red-700">
                        {error.message}
                    </Card>
                )}

                {result && (
                    <div className="space-y-5">
                        {/* Workload Distribution Chart */}
                        <WorkloadDistributionChart
                            result={result}
                            selectedPool={selectedPool}
                            onSelectPool={setSelectedPool}
                        />

                        {/* Cleaner Schedule Assignments Table */}
                        <CleanerAssignmentsTable
                            result={result}
                            selectedPool={selectedPool}
                            expandedCleanerId={expandedCleanerId}
                            onToggleExpand={(id) =>
                                setExpandedCleanerID((prev) => (prev === id ? null : id))
                            }
                        />
                    </div>
                )}
            </div>
        </div>
    );
}
