"use client";

import React, { useEffect, useState } from "react";
import { useRunGA } from "@/src/services/api/simulator/index";
import { CrossoverType, GARunResponse, MutationType, RunGAParams } from "@/src/services/api/simulator/types";
import CleanerAssignmentsTable from "./_component/simulator-cleanertable";
import OptimizationPerformanceChart from "./_component/simulator-opc";
import StatCard from "./_component/simulator-statcard";
import ShiftUtilizationChart from "./_component/simulator-suc";
import WorkloadDistributionChart from "./_component/simulator-wdc";
import { Card } from "@/src/components/tailgrids/core/card";
import { Input } from "@/src/components/tailgrids/core/input";
import { Label } from "@/src/components/tailgrids/core/label";
import { TextField } from "@/src/components/tailgrids/core/text-field";
import { Toggle } from "@/src/components/tailgrids/core/toggle";
import { Form } from "react-aria-components";
import { Select, SelectContent, SelectIndicator, SelectItem, SelectTrigger, SelectValue } from "@/src/components/tailgrids/core/select";
import { Button } from "@/src/components/tailgrids/core/button";
import { Spinner } from "@/src/components/tailgrids/core/spinner";
import { DatePicker, DatePickerGroup, DatePickerPopover, DatePickerTrigger } from "@/src/components/tailgrids/core/date-picker";
import { DateInput, DateSegment } from "@/src/components/tailgrids/core/date-field";
import { Calendar, CalendarCell, CalendarGrid, CalendarGridBody, CalendarGridHeader, CalendarHeader, CalendarHeading, NavButton } from "@/src/components/tailgrids/core/calendar";
import { CalendarDate, getLocalTimeZone, today } from "@internationalized/date";
import { FieldLabel } from "@/src/components/tailgrids/core/field";
import { CalendarIcon } from "@/src/components/common/sidebar/icon";
import { useReportFilters } from "@/src/services/api/report";

export default function ARGASimulatorPage() {
    // --- Form State ---
    const [zoneID, setZoneID] = useState<number>(1);
    const [scheduleDate, setScheduleDate] = useState<CalendarDate | null>(
        today(getLocalTimeZone())
    );
    const [useRestart, setUseRestart] = useState<boolean>(true);
    const [crossoverType, setCrossoverType] = useState<CrossoverType>("two_point");
    const [mutationType, setMutationType] = useState<MutationType>("neighbor");
    const [seed, setSeed] = useState<string>("1");
    const [saveToDb, setSaveToDb] = useState<boolean>(false);

    // --- UI Chart Controls ---
    const [showAvgFitness, setShowAvgFitness] = useState<boolean>(false);
    const [poolSelection, setPoolSelection] = useState<{ result: GARunResponse; pool: string } | null>(null);
    const [expandedCleanerId, setExpandedCleanerId] = useState<number | null>(null);
    const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);

    const { data: filters, isLoading: filtersLoading } = useReportFilters();
    const { mutate: runGA, data: result, isPending, error, reset } = useRunGA();

    const pools = result ? Object.keys(result.Capacity.Breakdown) : [];
    const defaultPool = pools.find((pool) => pool.includes("Shift 1 - Pekerja Am")) ?? pools[0] ?? "ALL";
    const selectedPool =
        result && poolSelection && poolSelection.result === result ? poolSelection.pool : defaultPool;

    // Live elapsed timer while ARGA is running (~30-60s)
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
        const payload: RunGAParams = {
            zone_id: zoneID,
            schedule_date: scheduleDate ?? today(getLocalTimeZone()),
            use_restart: useRestart,
            crossover_type: crossoverType,
            mutation_type: mutationType,
            seed: seed.trim() === "" ? null : Number(seed),
            save_to_db: saveToDb,
        };
        runGA(payload);
    };

    return (
        <div className="mt-6 space-y-5">
            {/* Header Section */}
            <div className="px-2 lg:px-6">
                <h1 className="mb-1 text-[28px] leading-8 font-medium text-text-primary">ARGA Simulator</h1>
                <p className="text-sm leading-5 text-text-tertiary">
                    Manually trigger and benchmark the Adaptive Restart Genetic Algorithm (normally
                    scheduled automatically at 12:00 AM).
                </p>
            </div>

            <div className="space-y-5 px-2 lg:px-5">
                <Card>
                    <Form onSubmit={handleSubmit}>
                        <div className="mb-4 flex items-center justify-between ">
                            <div>
                                <h2 className="font-semibold text-text-primary">
                                    Genetic Algorithm Parameters
                                </h2>
                            </div>
                            {result && (
                                <button
                                    type="button"
                                    onClick={() => reset()}
                                    className="text-xs font-medium text-gray-500 hover:text-gray-800-200"
                                >
                                    Clear Results
                                </button>
                            )}
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            {/* Zone ID */}
                            <TextField required className="gap-1.5">
                                <Label className="text-xs font-medium text-text-primary">
                                    Zone ID
                                </Label>
                                <Select
                                    label="Zone"
                                    value={zoneID}
                                    onChange={(key) => setZoneID(key)}
                                    placeholder="Select a Zone"
                                    aria-label="Zone"
                                    isRequired
                                    isDisabled={filtersLoading}
                                >
                                    <SelectTrigger>
                                        <SelectValue />
                                        <SelectIndicator />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {(filters?.zones ?? []).map((z) => (
                                            <SelectItem id={String(z.zoneID)} key={z.zoneID}>
                                                {z.zoneCode} - {z.zoneName}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </TextField>

                            {/* Schedule Date */}
                            <TextField required className="gap-1.5">
                                <Label className="text-xs font-medium text-text-primary">
                                    Schedule Date
                                </Label>
                                <DatePicker
                                    aria-label="Schedule Date"
                                    required
                                    className="w-full"
                                    value={scheduleDate}
                                    onChange={setScheduleDate}
                                >
                                    <DatePickerGroup className="relative w-full">
                                        <DateInput className="w-full pr-4 pl-11 text-sm py-1.5">
                                            {(segment) => <DateSegment segment={segment} />}
                                        </DateInput>
                                        <DatePickerTrigger className="absolute top-1/2 right-auto left-4 -translate-y-1/2 text-text-secondary hover:text-text-primary focus:outline-none">
                                            <CalendarIcon />
                                        </DatePickerTrigger>
                                    </DatePickerGroup>

                                    <DatePickerPopover>
                                        <Calendar>
                                            <CalendarHeader>
                                                <NavButton slot="previous" />
                                                <CalendarHeading />
                                                <NavButton slot="next" />
                                            </CalendarHeader>
                                            <CalendarGrid>
                                                <CalendarGridHeader />
                                                <CalendarGridBody>{(date) => <CalendarCell date={date} />}</CalendarGridBody>
                                            </CalendarGrid>
                                        </Calendar>
                                    </DatePickerPopover>
                                </DatePicker>
                            </TextField>

                            {/* Crossover Type */}
                            <div>
                                <Label className="mb-1.5 block text-xs font-medium text-text-primary">
                                    Crossover Operator
                                </Label>
                                <Select
                                    value={crossoverType}
                                    onChange={setCrossoverType}
                                    isRequired placeholder="Select a Crossover Operator"
                                    aria-label="Crossover Operator"
                                >
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem id="two_point">Two-Point (Default)</SelectItem>
                                        <SelectItem id="uniform">Uniform (Baseline)</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            {/* Mutation Type */}
                            <div>
                                <Label className="mb-1.5 block text-xs font-medium text-text-primary">
                                    Mutation Operator
                                </Label>
                                <Select
                                    value={mutationType}
                                    onChange={setMutationType}
                                    isRequired placeholder="Select a Mutation Operator"
                                    aria-label="Mutation Operator"
                                >
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem id="neighbor">Neighbor (Default)</SelectItem>
                                        <SelectItem id="random">Random (Baseline)</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            {/* Random Seed */}
                            <TextField className="gap-1.5">
                                <Label className="text-xs font-medium text-text-primary">
                                    Random Seed (Optional)
                                </Label>
                                <Input
                                    type="number"
                                    placeholder="e.g. 1 (blank = random)"
                                    value={seed}
                                    onChange={(e) => setSeed(e.target.value)}
                                    className="w-full px-3.5 py-2 text-sm"
                                />
                            </TextField>

                            {/* Use Adaptive Restart Toggle (TailGrids Switch) */}
                            <div className="flex items-center justify-between rounded-lg border border-card-border px-3.5 py-2">
                                <div>
                                    <p className="text-xs font-medium text-text-primary">
                                        Adaptive Restart (ARGA)
                                    </p>
                                    <p className="text-[11px] text-text-tertiary">
                                        {useRestart ? "Enabled (Proposed ARGA)" : "Disabled (Standard GA)"}
                                    </p>
                                </div>
                                <Toggle
                                    checked={useRestart}
                                    onChange={(e) => setUseRestart(e.target.checked)}
                                    aria-label="Adaptive Restart (ARGA)"
                                    size="md"
                                />
                            </div>

                            {/* Save to DB Toggle */}
                            <div className="flex items-center justify-between rounded-lg border border-card-border px-3.5 py-2">
                                <div>
                                    <p className="text-xs font-medium text-text-primary">
                                        Save to Database
                                    </p>
                                    <p className="text-[11px] text-text-tertiary">
                                        {saveToDb ? "Writes GASchedule & Assignments" : "Simulation only (Dry Run)"}
                                    </p>
                                </div>
                                <Toggle
                                    checked={saveToDb}
                                    onChange={(e) => setSaveToDb(e.target.checked)}
                                    aria-label="Save to Database"
                                    size="md"
                                />
                            </div>

                            {/* Submit Button */}
                            <div className="flex items-end">
                                <Button
                                    type="submit"
                                    isDisabled={isPending}
                                    className="inline-flex w-full h-full items-center justify-center gap-2"
                                >
                                    {isPending ? (
                                        <>
                                            <Spinner />
                                            Running ({elapsedSeconds}s)...
                                        </>
                                    ) : (
                                        "Run Optimization"
                                    )}
                                </Button>
                            </div>
                        </div>
                    </Form>
                </Card>

                {result && (
                    <div className="space-y-6">
                        {/* 1. Top 4 Summary KPI Cards (TailGrids style matching Overview) */}
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            <StatCard
                                title="Best Fitness Score"
                                value={result.Fitness.toFixed(4)}
                                subtext={`Balance: ${result.FitnessBreakdown.balance_penalty.toFixed(2)} | Travel: ${result.FitnessBreakdown.travel_penalty.toFixed(2)}`}
                                badge={
                                    result.Violations === 0
                                        ? { label: "0 Violations", tone: "success" }
                                        : { label: `${result.Violations} Violations`, tone: "error" }
                                }
                            />
                            <StatCard
                                title="Convergence & Restarts"
                                value={`Gen ${result.BestGeneration}`}
                                subtext={`Total: ${result.TotalGenerations} / ${result.Settings.MaxGenerations} gens`}
                                badge={{
                                    label: result.Settings.UseRestart
                                        ? `${result.RestartCount} Restarts`
                                        : "No Restart",
                                    tone: result.Settings.UseRestart ? "warning" : "primary",
                                }}
                            />
                            <StatCard
                                title="Overall Utilization"
                                value={`${(result.Capacity.Overall.UtilizationRatio * 100).toFixed(1)}%`}
                                subtext={`${result.Capacity.Overall.TotalTaskDuration} / ${result.Capacity.Overall.TotalCapacity} mins (${result.Capacity.Overall.TotalCleaners} cleaners)`}
                                badge={{
                                    label:
                                        result.Capacity.Overall.UtilizationRatio <= 1 ? "Feasible" : "Overloaded",
                                    tone: result.Capacity.Overall.UtilizationRatio <= 1 ? "success" : "error",
                                }}
                            />
                            <StatCard
                                title="Execution Time"
                                value={`${result.ExecutionSeconds.toFixed(2)}s`}
                                subtext={`Pop: ${result.Settings.PopulationSize} | Seed: ${result.Settings.Seed ?? "Random"}`}
                                badge={{
                                    label: result.Settings.UseRestart
                                        ? `ARGA`
                                        : "Standard GA",
                                    tone: "primary",
                                }}
                            />
                        </div>

                        {/* 2. Chart 1: Optimization Performance (Fitness vs Generation + Restart Lines) */}
                        <OptimizationPerformanceChart
                            result={result}
                            showAvgFitness={showAvgFitness}
                            onToggleAvg={() => setShowAvgFitness((v) => !v)}
                        />

                        {/* 3. Charts 2 & 3 Side-by-Side on Large Screens */}
                        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                            <div className="xl:col-span-7">
                                <WorkloadDistributionChart
                                    result={result}
                                    selectedPool={selectedPool}
                                    onSelectPool={(pool) => setPoolSelection({ result, pool })}
                                />
                            </div>
                            <div className="xl:col-span-5">
                                <ShiftUtilizationChart result={result} />
                            </div>
                        </div>

                        {/* 4. Cleaner Schedule Breakdown Table */}
                        <CleanerAssignmentsTable
                            result={result}
                            expandedCleanerId={expandedCleanerId}
                            onToggleExpand={(id) =>
                                setExpandedCleanerId((prev) => (prev === id ? null : id))
                            }
                        />
                    </div>
                )}
            </div>



        </div>
    );
}