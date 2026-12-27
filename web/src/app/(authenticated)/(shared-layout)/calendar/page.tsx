"use client";

import { useState } from "react";
import PageHeader from "@/src/components/common/page-header";
import { Card } from "@/src/components/tailgrids/core/card";
import { LeaveProps, useLeaves } from "@/src/services/api/leave";
import LeaveCalendar from "./_component/leave-calendar";
import LeaveTable from "./_component/leave-table";

const NONE: LeaveProps[] = [];

export default function CalendarPage() {
    const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
    const { data = NONE, isLoading, isError } = useLeaves(month.getFullYear(), month.getMonth() + 1);

    const stats = [
        ["Cleaners on leave", new Set(data.filter((l) => l.Status === "Approved").map((l) => l.UserID)).size],
        ["Pending requests", data.filter((l) => l.Status === "Pending").length],
    ] as const;

    return (
        <div className="mt-6 space-y-5">
            <PageHeader title="Calendar" href="/calendar" />
            <div className="grid items-start gap-5 px-2 lg:px-5 xl:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
                <LeaveCalendar month={month} leaves={data} onMove={(step) => setMonth(new Date(month.getFullYear(), month.getMonth() + step, 1))} />
                <div className="min-w-0 space-y-5">
                    <div className="grid grid-cols-2 gap-3">
                        {stats.map(([label, value]) => (
                            <Card key={label} className="p-4">
                                <p className="text-xs text-text-tertiary">{label}</p>
                                <p className="text-2xl font-semibold text-text-primary">{isLoading || isError ? "—" : value}</p>
                            </Card>
                        ))}
                    </div>
                    <LeaveTable data={data} isLoading={isLoading} isError={isError} />
                </div>
            </div>
        </div>
    );
}
