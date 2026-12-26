"use client";

import dayGridPlugin from "@fullcalendar/daygrid";
import FullCalendar from "@fullcalendar/react";

export default function CalendarPage() {
    return (
        <div className="mt-6 space-y-5 px-2 text-text-primary lg:px-6">
            <h1 className="text-[28px] leading-8 font-medium">Calendar</h1>
            {/* TODO: pass events from your API once you decide what to show */}
            <FullCalendar plugins={[dayGridPlugin]} initialView="dayGridMonth" height="auto" events={[]} />
        </div>
    );
}
