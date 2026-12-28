"use client";

import React, { useEffect, useState } from "react";
import AllZonesResult from "./_component/simulator-allzones";
import ZoneResult from "./_component/simulator-zoneresult";
import { useRunGA } from "@/src/services/api/simulator/index";
import { CrossoverType, MutationType, RunGAParams } from "@/src/services/api/simulator/types";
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
    const [zoneID, setZoneID] = useState<string>("all");
    const [scheduleDate, setScheduleDate] = useState<CalendarDate | null>(
        today(getLocalTimeZone())
    );
    const [useRestart, setUseRestart] = useState<boolean>(true);
    const [crossoverType, setCrossoverType] = useState<CrossoverType>("two_point");
    const [mutationType, setMutationType] = useState<MutationType>("neighbor");
    const [seed, setSeed] = useState<string>("1");
    const [saveToDb, setSaveToDb] = useState<boolean>(false);

    const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);

    const { data: filters, isLoading: filtersLoading } = useReportFilters();
    const { mutate: runGA, data: result, isPending, error, reset } = useRunGA();

    const zoneName = (id: number) => {
        const zone = filters?.zones.find((z) => Number(z.zoneID) === id);
        return zone ? `${zone.zoneCode} - ${zone.zoneName}` : `Zone ${id}`;
    };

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
            zone_id: zoneID === "all" ? "all" : Number(zoneID),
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
                                    onChange={(key) => setZoneID(String(key))}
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
                                        <SelectItem id="all">All Zones</SelectItem>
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

                {result && ("Results" in result
                    ? <AllZonesResult result={result} zoneName={zoneName} />
                    : <ZoneResult result={result} />)}
            </div>



        </div>
    );
}