"use client";

import { useMemo, useState } from "react";
import { toast } from "react-toastify";
import { type ColumnDef, getCoreRowModel, getFilteredRowModel, useReactTable } from "@tanstack/react-table";
import DataTable from "@/src/components/common/data-table";
import { Badge } from "@/src/components/tailgrids/core/badge";
import { Button } from "@/src/components/tailgrids/core/button";
import { Card, CardHeader, CardTitle } from "@/src/components/tailgrids/core/card";
import { InputGroup, InputGroupInput } from "@/src/components/tailgrids/core/input-group";
import { Spinner } from "@/src/components/tailgrids/core/spinner";
import { LeaveProps, useDecideLeave } from "@/src/services/api/leave";

const COLOR = { Pending: "warning", Approved: "success", Rejected: "error" } as const;
const day = (s: string) => new Date(`${s}T00:00`).toLocaleDateString("en-MY", { day: "2-digit", month: "short" });

export default function LeaveTable({ data, isLoading, isError }: { data: LeaveProps[]; isLoading: boolean; isError: boolean }) {
    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("");
    const { mutate, isPending } = useDecideLeave();

    const columns = useMemo<ColumnDef<LeaveProps>[]>(() => {
        const decide = (id: number, next: "Approved" | "Rejected") =>
            mutate({ id, status: next }, { onSuccess: () => toast.success(`Leave ${next.toLowerCase()}`), onError: (e) => toast.error(e.message) });
        return [
            {
                accessorKey: "Fullname", header: "Request",
                cell: ({ row: { original: l } }) => (
                    <div className="text-xs">
                        <p className="font-semibold text-text-primary">{l.Fullname}</p>
                        <p>{day(l.StartDate)}{l.EndDate !== l.StartDate && ` – ${day(l.EndDate)}`} · {l.LeaveType ?? "Leave"}</p>
                        {l.Reason && <p className="text-text-tertiary">{l.Reason}</p>}
                    </div>
                ),
            },
            {
                accessorKey: "Status", header: "Status", filterFn: "equalsString",
                cell: ({ row: { original: l } }) => l.Status !== "Pending" ? <Badge color={COLOR[l.Status]} size="sm">{l.Status}</Badge> : (
                    <div className="flex flex-col gap-1">
                        <Button className="h-7 px-2 text-xs" isDisabled={isPending} onClick={() => decide(l.LeaveID, "Approved")}>Approve</Button>
                        <Button appearance="outline" className="h-7 px-2 text-xs" isDisabled={isPending} onClick={() => decide(l.LeaveID, "Rejected")}>Deny</Button>
                    </div>
                ),
            },
        ];
    }, [mutate, isPending]);

    const columnFilters = useMemo(() => (status ? [{ id: "Status", value: status }] : []), [status]);
    const table = useReactTable({
        data, columns,
        state: { globalFilter: search, columnFilters },
        getCoreRowModel: getCoreRowModel(),
        getFilteredRowModel: getFilteredRowModel(),
    });

    return (
        <Card>
            <CardHeader className="mb-4 space-y-3">
                <CardTitle>Leave Requests</CardTitle>
                <div className="flex gap-2">
                    <InputGroup className="h-9">
                        <InputGroupInput placeholder="Search..." aria-label="Search requests" value={search} onChange={(e) => setSearch(e.target.value)} className="text-sm" />
                    </InputGroup>
                    <select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}
                        className="h-9 rounded-lg border border-card-border bg-card-background px-2 text-sm text-text-primary">
                        <option value="">All</option><option>Pending</option><option>Approved</option><option>Rejected</option>
                    </select>
                </div>
            </CardHeader>
            {isLoading ? <div className="flex h-40 items-center justify-center"><Spinner /></div>
                : <div className="max-h-130 overflow-y-auto"><DataTable table={table} empty={isError ? "Couldn’t load requests." : "No requests found."} /></div>}
        </Card>
    );
}
