"use client";

import { useState } from "react";
import { Input } from "@/src/components/tailgrids/core/input";
import { useCleaners } from "@/src/services/api/cleaner";

export default function CleanerPage() {
    const { data = [], isLoading, isError } = useCleaners();
    const [search, setSearch] = useState("");
    const rows = data.filter((c) => c.Fullname.toLowerCase().includes(search.toLowerCase()));

    return (
        <div className="mt-6 space-y-5 px-2 text-text-primary lg:px-6">
            <h1 className="text-[28px] leading-8 font-medium">Manage cleaners</h1>
            <Input placeholder="Search by name" aria-label="Search by name" value={search}
                onChange={(e) => setSearch(e.target.value)} className="w-full max-w-sm px-3 py-2 text-sm" />
            {isLoading ? <p>Loading cleaners…</p> : isError ? <p>Couldn’t load cleaners. Refresh to try again.</p> : (
                <div className="overflow-x-auto rounded-lg border border-card-surface-border">
                    <table className="w-full text-left text-sm">
                        <thead className="text-text-tertiary">
                            <tr>{["Name", "Category", "Zone", "Shift", "Phone", "Status"].map((h) => <th key={h} className="p-3 font-medium">{h}</th>)}</tr>
                        </thead>
                        <tbody>
                            {rows.map((c) => (
                                <tr key={c.UserID} className="border-t border-card-surface-border">
                                    <td className="p-3">{c.Fullname}<div className="text-text-tertiary">{c.Email}</div></td>
                                    <td className="p-3">{c.Category ?? "-"}</td>
                                    <td className="p-3">{c.zone?.ZoneCode ?? "-"}</td>
                                    <td className="p-3">{c.Shift ?? "-"}</td>
                                    <td className="p-3">{c.PhoneNo}</td>
                                    <td className="p-3">{c.IsActive ? "Active" : "Inactive"}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    {rows.length === 0 && <p className="p-3 text-sm text-text-tertiary">No cleaners found.</p>}
                </div>
            )}
        </div>
    );
}
