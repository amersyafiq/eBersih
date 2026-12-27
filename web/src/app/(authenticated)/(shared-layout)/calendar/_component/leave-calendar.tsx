"use client";

import { useMemo, useState } from "react";
import { CalendarDate } from "@internationalized/date";
import { Dialog, Heading, Modal, ModalOverlay } from "react-aria-components";
import { Button } from "@/src/components/tailgrids/core/button";
import {
    Calendar,
    CalendarHeader,
    CalendarYearPicker,
    NavButton,
} from "@/src/components/tailgrids/core/calendar"; // adjust path if needed
import type { LeaveProps } from "@/src/services/api/leave";
import { cn } from "@/src/utils/cn";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MAX_VISIBLE_LANES = 3;

// Hardcoded for now: Monday to Saturday (0 = Sunday)
const isOperational = (date: Date) => date.getDay() !== 0;

const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const formatDate = (dateStr: string) => {
    const [y, m, d] = dateStr.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-MY", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
    });
};

const getDayCount = (start: string, end: string) => {
    const [sy, sm, sd] = start.split("-").map(Number);
    const [ey, em, ed] = end.split("-").map(Number);
    const diff = Date.UTC(ey, em - 1, ed) - Date.UTC(sy, sm - 1, sd);
    return Math.round(diff / 86_400_000) + 1;
};

interface WeekSegment {
    leave: LeaveProps;
    startCol: number; // 1..7
    span: number; // 1..7
    lane: number; // 0..n
    isStart: boolean;
    isEnd: boolean;
}

function buildWeekSegments(days: Date[], approvedLeaves: LeaveProps[]) {
    const weekStart = iso(days[0]);
    const weekEnd = iso(days[6]);

    const overlapping = approvedLeaves
        .filter((l) => l.StartDate <= weekEnd && l.EndDate >= weekStart)
        .map((leave) => {
            const barStart = leave.StartDate > weekStart ? leave.StartDate : weekStart;
            const barEnd = leave.EndDate < weekEnd ? leave.EndDate : weekEnd;
            const startCol = days.findIndex((d) => iso(d) === barStart) + 1;
            const endCol = days.findIndex((d) => iso(d) === barEnd) + 1;
            return {
                leave,
                startCol,
                endCol,
                span: endCol - startCol + 1,
                isStart: leave.StartDate >= weekStart,
                isEnd: leave.EndDate <= weekEnd,
            };
        })
        // Sort longest multi-day bars first so ranges stay neatly stacked on top
        .sort((a, b) => a.startCol - b.startCol || b.span - a.span || a.leave.LeaveID - b.leave.LeaveID);

    const laneEnds: number[] = [];
    const segments: WeekSegment[] = overlapping.map(({ endCol, ...seg }) => {
        let lane = laneEnds.findIndex((end) => end < seg.startCol);
        if (lane === -1) {
            lane = laneEnds.length;
            laneEnds.push(endCol);
        } else {
            laneEnds[lane] = endCol;
        }
        return { ...seg, lane };
    });

    const hiddenByCol = Array.from({ length: 7 }, () => [] as LeaveProps[]);
    for (const seg of segments) {
        if (seg.lane >= MAX_VISIBLE_LANES) {
            for (let col = seg.startCol; col < seg.startCol + seg.span; col++) {
                hiddenByCol[col - 1].push(seg.leave);
            }
        }
    }

    const visibleSegments = segments.filter((s) => s.lane < MAX_VISIBLE_LANES);
    const visibleLaneCount = Math.min(laneEnds.length, MAX_VISIBLE_LANES);

    return { visibleSegments, visibleLaneCount, hiddenByCol };
}

export default function LeaveCalendar({
    month,
    leaves,
    onMonthChange,
}: {
    month: Date;
    leaves: LeaveProps[];
    onMonthChange: (date: Date) => void;
}) {
    const [selectedLeave, setSelectedLeave] = useState<LeaveProps | null>(null);
    const [overflowDay, setOverflowDay] = useState<{ date: string; leaves: LeaveProps[] } | null>(null);

    const y = month.getFullYear();
    const m = month.getMonth();
    const focusedValue = new CalendarDate(y, m + 1, 1);
    const todayKey = iso(new Date());

    const approvedLeaves = useMemo(
        () => leaves.filter((l) => l.Status === "Approved"),
        [leaves],
    );

    const weeks = useMemo(() => {
        const offset = new Date(y, m, 1).getDay();
        const totalCells = Math.ceil((offset + new Date(y, m + 1, 0).getDate()) / 7) * 7;
        const result: Date[][] = [];
        for (let i = 0; i < totalCells; i += 7) {
            result.push(Array.from({ length: 7 }, (_, d) => new Date(y, m, i + d - offset + 1)));
        }
        return result;
    }, [y, m]);

    return (
        <>
            <Calendar
                aria-label="Leave calendar"
                readonly={true}
                focusedValue={focusedValue}
                onFocusChange={(date) => {
                    if (date.year !== focusedValue.year || date.month !== focusedValue.month) {
                        onMonthChange(new Date(date.year, date.month - 1, 1));
                    }
                }}
                className="min-w-0 overflow-hidden rounded-2xl border-card-border bg-card-background p-0 shadow-none sm:p-0"
            >
                <CalendarHeader className="mb-0 items-center justify-between p-4">
                    <div className="flex items-center gap-2">
                        <h2 className="text-lg font-semibold text-text-primary">
                            {month.toLocaleDateString("en-MY", { month: "long", year: "numeric" })}
                        </h2>
                        <CalendarYearPicker className="h-8 text-xs sm:h-8" />
                    </div>
                    <div className="flex gap-1">
                        <NavButton slot="previous" />
                        <NavButton slot="next" />
                    </div>
                </CalendarHeader>

                {/* Weekday Header */}
                <div className="grid grid-cols-7 border-t border-card-border text-center text-sm font-medium text-text-primary">
                    {DAYS.map((day) => (
                        <div key={day} className="py-3">
                            {day}
                        </div>
                    ))}
                </div>

                {/* Week Rows */}
                <div>
                    {weeks.map((days) => {
                        const weekKey = iso(days[0]);
                        const { visibleSegments, visibleLaneCount, hiddenByCol } = buildWeekSegments(
                            days,
                            approvedLeaves,
                        );

                        return (
                            <div
                                key={weekKey}
                                className="relative grid grid-cols-7 border-t border-card-border"
                            >
                                {/* Background Day Cells */}
                                {days.map((date) => {
                                    const key = iso(date);
                                    const inMonth = date.getMonth() === m;
                                    const open = isOperational(date);

                                    return (
                                        <div
                                            key={key}
                                            className={cn(
                                                "min-h-24 min-w-0 border-r border-card-border p-1.5 last:border-r-0 md:min-h-28",
                                                open ? "bg-primary-500/5" : "bg-background-gray-secondary",
                                                !inMonth && "opacity-40",
                                            )}
                                        >
                                            <div className="flex items-center justify-between">
                                                <span
                                                    className={cn(
                                                        "inline-flex size-6 items-center justify-center rounded-full text-xs font-medium",
                                                        key === todayKey
                                                            ? "bg-primary-500 text-white"
                                                            : "text-text-primary",
                                                    )}
                                                >
                                                    {date.getDate()}
                                                </span>
                                                {!open && inMonth && (
                                                    <span className="text-[10px] text-text-tertiary">
                                                        Off
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}

                                {/* Connected Event Bars Overlay */}
                                {visibleLaneCount > 0 && (
                                    <div className="pointer-events-none absolute inset-x-0 top-8 grid grid-cols-7 gap-y-1">
                                        {visibleSegments.map((seg) => (
                                            <button
                                                key={`${weekKey}-${seg.leave.LeaveID}`}
                                                type="button"
                                                onClick={() => setSelectedLeave(seg.leave)}
                                                title={`${seg.leave.Fullname} (${seg.leave.LeaveType ?? "Leave"})`}
                                                style={{
                                                    gridColumn: `${seg.startCol} / span ${seg.span}`,
                                                    gridRow: seg.lane + 1,
                                                }}
                                                className={cn(
                                                    "pointer-events-auto truncate bg-primary-500/15 px-2 py-0.5 text-left text-[11px] font-medium text-text-primary transition hover:bg-primary-500/25 focus-visible:outline-2 focus-visible:outline-primary-500",
                                                    seg.isStart
                                                        ? "ml-1 rounded-l-sm border-l-3 border-primary-500"
                                                        : "ml-0",
                                                    seg.isEnd ? "mr-1 rounded-r-sm" : "mr-0",
                                                )}
                                            >
                                                {seg.isStart || seg.startCol === 1
                                                    ? seg.leave.Fullname
                                                    : "\u00A0"}
                                            </button>
                                        ))}
                                    </div>
                                )}

                                {/* Overflow "+N more" Buttons */}
                                <div className="pointer-events-none absolute inset-x-0 bottom-1 grid grid-cols-7 px-1">
                                    {hiddenByCol.map((list, idx) => (
                                        <div key={idx} className="min-w-0">
                                            {list.length > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setOverflowDay({
                                                            date: iso(days[idx]),
                                                            leaves: list,
                                                        })
                                                    }
                                                    className="pointer-events-auto text-[10px] font-medium text-text-tertiary hover:text-primary-500"
                                                >
                                                    +{list.length} more
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </Calendar>

            {/* Leave Detail Modal */}
            <ModalOverlay
                isOpen={!!selectedLeave}
                onOpenChange={(open) => {
                    if (!open) setSelectedLeave(null);
                }}
                isDismissable
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]"
            >
                <Modal className="w-full max-w-md rounded-2xl border border-card-border bg-card-background p-5 shadow-xl outline-none">
                    <Dialog className="outline-none">
                        {({ close }) => {
                            if (!selectedLeave) return null;
                            const totalDays = getDayCount(
                                selectedLeave.StartDate,
                                selectedLeave.EndDate,
                            );
                            const reason =
                                "Reason" in selectedLeave &&
                                typeof selectedLeave.Reason === "string"
                                    ? selectedLeave.Reason
                                    : null;

                            return (
                                <div className="space-y-4">
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <Heading
                                                slot="title"
                                                className="text-lg font-semibold text-text-primary"
                                            >
                                                {selectedLeave.Fullname}
                                            </Heading>
                                            <p className="text-sm text-text-tertiary">
                                                {selectedLeave.LeaveType ?? "Leave"}
                                            </p>
                                        </div>
                                        <span className="rounded-full bg-green-500/15 px-2.5 py-0.5 text-xs font-medium text-green-600">
                                            {selectedLeave.Status}
                                        </span>
                                    </div>

                                    <div className="space-y-2 rounded-xl border border-card-border bg-background-gray-secondary p-3.5 text-sm">
                                        <div className="flex justify-between gap-4">
                                            <span className="text-text-tertiary">From</span>
                                            <span className="font-medium text-text-primary">
                                                {formatDate(selectedLeave.StartDate)}
                                            </span>
                                        </div>
                                        <div className="flex justify-between gap-4">
                                            <span className="text-text-tertiary">To</span>
                                            <span className="font-medium text-text-primary">
                                                {formatDate(selectedLeave.EndDate)}
                                            </span>
                                        </div>
                                        <div className="flex justify-between gap-4 border-t border-card-border pt-2">
                                            <span className="text-text-tertiary">Duration</span>
                                            <span className="font-medium text-text-primary">
                                                {totalDays} {totalDays === 1 ? "day" : "days"}
                                            </span>
                                        </div>
                                        {reason && (
                                            <div className="border-t border-card-border pt-2">
                                                <p className="text-text-tertiary">Reason</p>
                                                <p className="mt-0.5 text-text-primary">{reason}</p>
                                            </div>
                                        )}
                                    </div>

                                    <div className="flex justify-end">
                                        <Button appearance="outline" onClick={close}>
                                            Close
                                        </Button>
                                    </div>
                                </div>
                            );
                        }}
                    </Dialog>
                </Modal>
            </ModalOverlay>

            {/* Overflow Day List Modal */}
            <ModalOverlay
                isOpen={!!overflowDay}
                onOpenChange={(open) => {
                    if (!open) setOverflowDay(null);
                }}
                isDismissable
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]"
            >
                <Modal className="w-full max-w-sm rounded-2xl border border-card-border bg-card-background p-5 shadow-xl outline-none">
                    <Dialog className="outline-none">
                        {({ close }) => {
                            if (!overflowDay) return null;
                            return (
                                <div className="space-y-3">
                                    <Heading
                                        slot="title"
                                        className="text-base font-semibold text-text-primary"
                                    >
                                        More leaves on {formatDate(overflowDay.date)}
                                    </Heading>
                                    <div className="space-y-1.5">
                                        {overflowDay.leaves.map((leave) => (
                                            <button
                                                key={leave.LeaveID}
                                                type="button"
                                                onClick={() => {
                                                    setOverflowDay(null);
                                                    setSelectedLeave(leave);
                                                }}
                                                className="flex w-full items-center justify-between rounded-lg border border-card-border px-3 py-2 text-left text-sm transition hover:bg-primary-500/5"
                                            >
                                                <span className="font-medium text-text-primary">
                                                    {leave.Fullname}
                                                </span>
                                                <span className="text-xs text-text-tertiary">
                                                    {leave.LeaveType ?? "Leave"}
                                                </span>
                                            </button>
                                        ))}
                                    </div>
                                    <div className="flex justify-end pt-1">
                                        <Button appearance="outline" onClick={close}>
                                            Close
                                        </Button>
                                    </div>
                                </div>
                            );
                        }}
                    </Dialog>
                </Modal>
            </ModalOverlay>
        </>
    );
}
