"use client";

import { ReactNode, useState } from "react";
import { type ColumnDef, getCoreRowModel, getFilteredRowModel, getPaginationRowModel, type OnChangeFn, type RowSelectionState, useReactTable } from "@tanstack/react-table";
import DataTable from "@/src/components/common/data-table";
import { Button } from "@/src/components/tailgrids/core/button";
import { Card, CardHeader, CardTitle } from "@/src/components/tailgrids/core/card";
import { InputGroup, InputGroupInput } from "@/src/components/tailgrids/core/input-group";

export default function TableCard<T>({ title, data, columns, actions, loading, rowId, selection, onSelect }: {
    title: string; data: T[]; columns: ColumnDef<T>[]; actions?: ReactNode; loading?: boolean;
    rowId: (row: T) => string; selection?: RowSelectionState; onSelect?: OnChangeFn<RowSelectionState>;
}) {
    const [search, setSearch] = useState("");
    const table = useReactTable({
        data, columns, getRowId: rowId,
        state: { globalFilter: search, rowSelection: selection ?? {} },
        onRowSelectionChange: onSelect,
        onGlobalFilterChange: setSearch,
        autoResetPageIndex: false,
        getCoreRowModel: getCoreRowModel(),
        getFilteredRowModel: getFilteredRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
    });
    const { pageIndex } = table.getState().pagination;

    return (
        <Card>
            <CardHeader className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <CardTitle>{title}</CardTitle>
                <div className="flex flex-wrap items-center gap-2">
                    <InputGroup className="h-9 w-56">
                        <InputGroupInput placeholder="Search..." aria-label={`Search ${title}`} value={search}
                            onChange={(e) => { setSearch(e.target.value); table.setPageIndex(0); }} className="text-sm" />
                    </InputGroup>
                    {actions}
                </div>
            </CardHeader>
            <DataTable table={table} empty={loading ? "Loading..." : "Nothing to show."} />
            <div className="mt-3 flex items-center justify-end gap-2 text-xs text-text-tertiary">
                Page {pageIndex + 1} of {Math.max(1, table.getPageCount())}
                <Button appearance="outline" className="h-7 px-2" isDisabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()}>‹</Button>
                <Button appearance="outline" className="h-7 px-2" isDisabled={!table.getCanNextPage()} onClick={() => table.nextPage()}>›</Button>
            </div>
        </Card>
    );
}
