"use client";

import { Button } from "@/src/components/tailgrids/core/button";
import { Card } from "@/src/components/tailgrids/core/card";
import type { LeaveProps } from "@/src/services/api/leave";

// Hardcoded for now: Monday to Saturday (0 = Sunday)
const isOperational = (date: Date) => date.getDay() !== 0;
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export default function LeaveCalendar({ month, leaves, onMove }: { month: Date; leaves: LeaveProps[]; onMove: (step: number) => void }) {
    const y = month.getFullYear(), m = month.getMonth();
    const offset = month.getDay();
    const cells = Math.ceil((offset + new Date(y, m + 1, 0).getDate()) / 7) * 7;
    const today = iso(new Date());

    return (
        <Card className="min-w-0 overflow-hidden p-0">
            <div className="flex items-center justify-between p-4">
                <h2 className="text-lg font-semibold text-text-primary">{month.toLocaleDateString("en-MY", { month: "long", year: "numeric" })}</h2>
                <div className="flex gap-2">
                    <Button appearance="outline" aria-label="Previous month" className="h-8 px-3" onClick={() => onMove(-1)}>‹</Button>
                    <Button appearance="outline" aria-label="Next month" className="h-8 px-3" onClick={() => onMove(1)}>›</Button>
                </div>
            </div>
            <div className="grid grid-cols-7 text-center text-sm font-medium text-text-primary">
                {DAYS.map((d) => <div key={d} className="py-3">{d}</div>)}
            </div>
            <div className="grid grid-cols-7">
                {Array.from({ length: cells }, (_, i) => {
                    const date = new Date(y, m, i - offset + 1);
                    const key = iso(date);
                    const inMonth = date.getMonth() === m;
                    const open = isOperational(date);
                    const events = inMonth && open ? leaves.filter((l) => l.Status === "Approved" && l.StartDate <= key && l.EndDate >= key) : [];
                    return (
                        <div key={key} className={`min-h-24 min-w-0 border-t border-r border-card-border p-1.5 md:min-h-28 ${open ? "bg-primary-500/5" : "bg-background-gray-secondary"} ${inMonth ? "" : "opacity-40"}`}>
                            <span className={`inline-flex size-6 items-center justify-center rounded-full text-xs font-medium ${key === today ? "bg-primary-500 text-white" : "text-text-primary"}`}>{date.getDate()}</span>
                            {!open && inMonth && <span className="float-right text-[10px] text-text-tertiary">Off</span>}
                            {events.slice(0, 2).map((l) => (
                                <div key={l.LeaveID} title={`${l.Fullname} (${l.LeaveType ?? "Leave"})`}
                                    className="mt-1 truncate rounded-sm border-l-3 border-primary-500 bg-card-background px-1.5 py-0.5 text-[11px] text-text-primary">{l.Fullname}</div>
                            ))}
                            {events.length > 2 && <p className="mt-0.5 text-[11px] text-text-tertiary" title={events.slice(2).map((l) => l.Fullname).join(", ")}>+{events.length - 2} more</p>}
                        </div>
                    );
                })}
            </div>
        </Card>
    );
}
