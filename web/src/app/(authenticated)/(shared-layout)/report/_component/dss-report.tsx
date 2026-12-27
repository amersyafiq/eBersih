"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { type ColumnDef, getCoreRowModel, getFilteredRowModel, getSortedRowModel, useReactTable } from "@tanstack/react-table";
import DataTable from "@/src/components/common/data-table";
import PageHeader from "@/src/components/common/page-header";
import { Button } from "@/src/components/tailgrids/core/button";
import { Card } from "@/src/components/tailgrids/core/card";
import { request } from "@/src/services/api/request";

type Row = Record<string, string | number | null>;
const INPUT = "h-9 rounded-lg border border-card-border bg-card-background px-3 text-sm text-text-primary";
const NONE: Row[] = [];
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export default function DssReport({ title, slug, columns, note }: { title: string; slug: string; columns: [string, string][]; note: string }) {
    const [start, setStart] = useState(() => iso(new Date(Date.now() - 29 * 86400000)));
    const [end, setEnd] = useState(() => iso(new Date()));
    const [search, setSearch] = useState("");
    const { data = NONE, isLoading, error } = useQuery({
        queryKey: ["report", slug, start, end],
        queryFn: () => request<Row[]>(`/api/report/${slug}?start=${start}&end=${end}`),
        enabled: !!start && !!end,
    });

    const defs: ColumnDef<Row>[] = columns.map(([key, label]) => ({
        accessorKey: key,
        header: ({ column }) => <button onClick={column.getToggleSortingHandler()}>{label} ↕</button>,
        cell: ({ getValue }) => getValue<string | number | null>() ?? "—",
    }));
    const table = useReactTable({
        data, columns: defs,
        state: { globalFilter: search },
        onGlobalFilterChange: setSearch,
        getCoreRowModel: getCoreRowModel(),
        getFilteredRowModel: getFilteredRowModel(),
        getSortedRowModel: getSortedRowModel(),
    });

    const counts = data.reduce<Record<string, number>>((all, r) => ({ ...all, [String(r.action)]: (all[String(r.action)] ?? 0) + 1 }), {});
    const worst = data.filter((r) => typeof r.score === "number").slice(0, 5);

    const exportCsv = () => {
        // a leading quote stops spreadsheet apps running a value as a formula
        const cell = (v: unknown) => `"${String(v ?? "").replace(/^[=+@-]/, "'$&").replace(/"/g, '""')}"`;
        const lines = [columns.map((c) => cell(c[1])), ...table.getRowModel().rows.map((r) => columns.map((c) => cell(r.original[c[0]])))];
        const link = document.createElement("a");
        link.href = URL.createObjectURL(new Blob(["\ufeff" + lines.map((l) => l.join(",")).join("\n")], { type: "text/csv" }));
        link.download = `${slug}_${start}_${end}.csv`;
        link.click();
        URL.revokeObjectURL(link.href);
    };

    return (
        <div className="mt-6 space-y-5">
            <PageHeader title={title} href={`/report/${slug}`} />
            <div className="space-y-5 px-2 lg:px-5">
                <div className="flex flex-wrap items-center gap-2">
                    <input type="date" aria-label="From" value={start} max={end} onChange={(e) => setStart(e.target.value)} className={INPUT} />
                    <input type="date" aria-label="To" value={end} min={start} onChange={(e) => setEnd(e.target.value)} className={INPUT} />
                    <input placeholder="Search..." aria-label="Search" value={search} onChange={(e) => setSearch(e.target.value)} className={INPUT} />
                    <Button appearance="outline" className="h-9 px-3 text-xs" isDisabled={!data.length} onClick={exportCsv}>Export CSV</Button>
                </div>

                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    {Object.entries(counts).map(([label, n]) => (
                        <Card key={label} className="p-4">
                            <p className="text-xs text-text-tertiary">{label}</p>
                            <p className="text-2xl font-semibold text-text-primary">{n}</p>
                        </Card>
                    ))}
                </div>

                {worst.length > 0 && (
                    <Card className="space-y-2 p-4">
                        <h2 className="text-sm font-semibold text-text-primary">Lowest scores (out of 100)</h2>
                        {worst.map((r, i) => (
                            <div key={i} className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)_3rem] items-center gap-3 text-xs text-text-secondary">
                                <span className="truncate">{r.name}</span>
                                <span className="h-2 rounded-full bg-background-gray-secondary"><span className="block h-2 rounded-full bg-primary-500" style={{ width: `${r.score}%` }} /></span>
                                <span className="text-right">{r.score}</span>
                            </div>
                        ))}
                    </Card>
                )}

                <Card>
                    <p className="mb-3 text-xs text-text-tertiary">{note}</p>
                    <DataTable table={table} empty={isLoading ? "Loading..." : error ? error.message : "No data for this period."} />
                </Card>
            </div>
        </div>
    );
}
