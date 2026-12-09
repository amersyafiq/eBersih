"use client";

import React, { useState } from "react";
import { Card } from "@/src/components/tailgrids/core/card";
import { Form } from "react-aria-components";
import { Select, SelectContent, SelectIndicator, SelectItem, SelectTrigger, SelectValue } from "@/src/components/tailgrids/core/select";
import { Button } from "@/src/components/tailgrids/core/button";
import { Spinner } from "@/src/components/tailgrids/core/spinner";
import { useGAPerformanceReport, useReportFilters } from "@/src/services/api/report";
import GAPerformanceChart from "./_component/ga-performance-chart";
import GAPerformanceTable from "./_component/ga-performance-table";

export default function GAPerformanceReportPage() {
    const { data: filters, isLoading: filtersLoading } = useReportFilters();
    const {
        mutate: fetchReport,
        data: result,
        isPending,
        error,
        reset,
    } = useGAPerformanceReport();

    const [selectedDate, setSelectedDate] = useState<string>("");
    const [selectedZone, setSelectedZone] = useState<string>("ALL");
    const [chartZone, setChartZone] = useState<string>("ALL");

    // Derive default date without calling setState in useEffect
    const activeDate = selectedDate || filters?.dates?.[0] || "";

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!activeDate) return;

        setChartZone("ALL");
        fetchReport({
            schedule_date: activeDate,
            zone_id: selectedZone === "ALL" ? null : Number(selectedZone),
        });
    };

    const handleClear = () => {
        setChartZone("ALL");
        reset();
    };

    return (
        <div className="mt-6 space-y-5">
            {/* Header Section */}
            <div className="px-2 lg:px-6">
                <h1 className="mb-1 text-[28px] leading-8 font-medium text-text-primary">
                    GA Performance Report
                </h1>
                <p className="text-sm leading-5 text-text-tertiary">
                    Evaluate Adaptive Restart Genetic Algorithm convergence, execution time, and
                    penalty breakdowns across zones.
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
                                    onClick={handleClear}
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
                                value={activeDate}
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

                            {/* Spacer on lg screens */}
                            <div className="hidden lg:block" />

                            {/* Submit Button */}
                            <div className="flex items-end">
                                <Button
                                    type="submit"
                                    isDisabled={isPending || !activeDate}
                                    className="inline-flex h-10 w-full items-center justify-center gap-2"
                                >
                                    {isPending ? (
                                        <>
                                            <Spinner />
                                            Fetching...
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
                        {/* Multi-Zone Optimization Performance Chart */}
                        <GAPerformanceChart
                            result={result}
                            chartZone={chartZone}
                            onSelectChartZone={setChartZone}
                        />

                        {/* Zone GA Performance Summary Table */}
                        <GAPerformanceTable result={result} chartZone={chartZone} />
                    </div>
                )}
            </div>
        </div>
    );
}