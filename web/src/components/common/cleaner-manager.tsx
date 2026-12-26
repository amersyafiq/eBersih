"use client";

import { useMemo, useState } from "react";
import { toast } from "react-toastify";
import { type ColumnDef, getCoreRowModel, getFilteredRowModel, useReactTable } from "@tanstack/react-table";
import DataTable from "@/src/components/common/data-table";
import { SearchIcon } from "@/src/components/common/header/icons";
import { Badge } from "@/src/components/tailgrids/core/badge";
import { Button } from "@/src/components/tailgrids/core/button";
import { Card, CardHeader, CardTitle } from "@/src/components/tailgrids/core/card";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/src/components/tailgrids/core/input-group";
import { Spinner } from "@/src/components/tailgrids/core/spinner";
import { useAssignCleaner, useCleaners, useCompanyZones, useUnassignedCleaners } from "@/src/services/api/cleaner";
import type { CleanerProps } from "@/src/services/api/cleaner/types";
import AppDialog from "@/src/components/common/app-dialog";

const NONE: CleanerProps[] = [];

const SHIFTS = ["1", "2a", "3"] as const;
const SELECT = "h-9 w-full rounded-lg border border-card-border bg-card-background px-3 text-sm text-text-primary";

// companyId is only needed for Facility Admin; the API ignores it for contractors
export default function CleanerManager({ companyId }: { companyId?: number }) {
    const [search, setSearch] = useState("");
    const [adding, setAdding] = useState(false);
    const [removing, setRemoving] = useState<CleanerProps | null>(null);
    const [zoneId, setZoneId] = useState<number>();
    const [shift, setShift] = useState("");

    const { data = NONE, isLoading, isError } = useCleaners(companyId);
    const { data: zones = [] } = useCompanyZones(companyId);
    const unassigned = useUnassignedCleaners(adding, companyId);
    const assign = useAssignCleaner(companyId);
    const zone = zoneId ?? zones[0]?.ZoneID;

    const save = (id: number, target: number | null, message: string) =>
        assign.mutate({ id, zoneId: target, shift }, {
            onSuccess: () => { toast.success(message); setRemoving(null); },
            onError: (e) => toast.error(e.message),
        });

    const columns = useMemo<ColumnDef<CleanerProps>[]>(() => [
        {
            accessorKey: "Fullname", header: "Cleaner",
            cell: ({ row }) => (
                <div className="flex flex-col">
                    <span className="text-xs text-text-tertiary">ID: {row.original.UserID}</span>
                    <span className="font-semibold text-text-primary">{row.original.Fullname}</span>
                </div>
            ),
        },
        { accessorKey: "Email", header: "Contact", cell: ({ row }) => <div className="text-xs">{row.original.Email}<br />{row.original.PhoneNo}</div> },
        { accessorKey: "Category", header: "Category", cell: ({ row }) => row.original.Category ?? "—" },
        {
            id: "zone", header: "Zone & Shift", accessorFn: (r) => r.zone?.ZoneCode ?? "",
            cell: ({ row }) => (
                <div className="flex items-center gap-1.5 text-xs whitespace-nowrap">
                    {row.original.zone ? <Badge color="primary" size="sm">{row.original.zone.ZoneCode}</Badge> : "No zone"}
                    {row.original.Shift && <span className="text-text-tertiary">Shift {row.original.Shift}</span>}
                </div>
            ),
        },
        {
            id: "actions", header: "Action",
            cell: ({ row }) => (
                <Button appearance="outline" className="h-8 px-2.5 text-xs" onClick={() => setRemoving(row.original)}>Remove</Button>
            ),
        },
    ], []);

    const table = useReactTable({
        data, columns,
        state: { globalFilter: search },
        onGlobalFilterChange: setSearch,
        getCoreRowModel: getCoreRowModel(),
        getFilteredRowModel: getFilteredRowModel(),
    });

    return (
        <>
                <Card>
                    <CardHeader className="mb-6 flex flex-wrap items-center justify-between gap-3">
                        <CardTitle>Company Cleaners</CardTitle>
                        <div className="flex items-center gap-2">
                            <InputGroup className="h-9">
                                <InputGroupAddon align="inline-start" className="pr-0 text-icon-tertiary"><SearchIcon className="size-4" /></InputGroupAddon>
                                <InputGroupInput placeholder="Search cleaner..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-2 text-sm" />
                            </InputGroup>
                            <Button onClick={() => setAdding(true)} className="h-9 px-3.5 text-xs font-medium whitespace-nowrap">+ Add Cleaner</Button>
                        </div>
                    </CardHeader>
                    {isLoading ? <div className="flex h-80 items-center justify-center"><Spinner /></div>
                        : <DataTable table={table} empty={isError ? "Couldn’t load cleaners." : "No matching cleaners found."} />}
                </Card>

            <AppDialog open={adding} onClose={() => setAdding(false)} title="Add Cleaner" description="Assign an unassigned cleaner to one of your zones.">
                <div className="grid grid-cols-2 gap-2">
                    <select aria-label="Zone" value={zone ?? ""} onChange={(e) => setZoneId(Number(e.target.value))} className={SELECT}>
                        {zones.map((z) => <option key={z.ZoneID} value={z.ZoneID}>{z.ZoneName}</option>)}
                    </select>
                    <select aria-label="Shift" value={shift} onChange={(e) => setShift(e.target.value)} className={SELECT}>
                        <option value="" disabled>Select shift</option>
                        {SHIFTS.map((s) => <option key={s} value={s}>Shift {s}</option>)}
                    </select>
                </div>
                {unassigned.isLoading ? <Spinner />
                    : unassigned.isError ? <p className="text-sm text-text-secondary">Couldn’t load cleaners.</p>
                    : !unassigned.data?.length ? <p className="text-sm text-text-secondary">No unassigned cleaners.</p>
                    : (
                        <ul className="divide-y divide-card-border rounded-lg border border-card-border">
                            {unassigned.data.map((c) => (
                                <li key={c.UserID} className="flex items-center justify-between gap-3 px-3 py-2.5">
                                    <div className="text-xs">
                                        <p className="font-medium text-text-primary">{c.Fullname}</p>
                                        <p className="text-text-tertiary">{c.Category ?? "No category"} · {c.PhoneNo}</p>
                                    </div>
                                    <Button className="h-8 px-3 text-xs" isDisabled={!zone || !shift || assign.isPending}
                                        onClick={() => save(c.UserID, zone!, `${c.Fullname} added`)}>Add</Button>
                                </li>
                            ))}
                        </ul>
                    )}
            </AppDialog>

            <AppDialog open={!!removing} onClose={() => setRemoving(null)} title="Remove cleaner"
                description={`Unassign ${removing?.Fullname} from your company and zone? The account isn’t deleted.`}
                action={<Button size="lg" className="px-3.5 text-sm" isDisabled={assign.isPending}
                    onClick={() => save(removing!.UserID, null, "Cleaner removed")}>Remove</Button>} />
        </>
    );
}
