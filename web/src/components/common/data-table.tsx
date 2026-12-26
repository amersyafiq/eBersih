import { flexRender, type Table } from "@tanstack/react-table";
import { TableBody, TableCell, TableHead, TableHeader, TableRoot, TableRow } from "@/src/components/tailgrids/core/table";

const HEAD = "px-4 py-2.5 text-xs leading-4 font-semibold whitespace-nowrap text-text-secondary";

export default function DataTable<T>({ table, empty }: { table: Table<T>; empty: string }) {
    return (
        <div className="overflow-x-auto">
            <TableRoot className="w-full rounded-none border-none">
                <TableHeader>
                    {table.getHeaderGroups().map((group) => (
                        <TableRow key={group.id} className="[&_th]:border-t">
                            {group.headers.map((h) => (
                                <TableHead key={h.id} className={HEAD}>{flexRender(h.column.columnDef.header, h.getContext())}</TableHead>
                            ))}
                        </TableRow>
                    ))}
                </TableHeader>
                <TableBody>
                    {table.getRowModel().rows.map((row) => (
                        <TableRow key={row.id} className="[&_td]:border-none">
                            {row.getVisibleCells().map((cell) => (
                                <TableCell key={cell.id} className="px-4 py-3.5 text-sm leading-5">
                                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                </TableCell>
                            ))}
                        </TableRow>
                    ))}
                </TableBody>
            </TableRoot>
            {table.getRowModel().rows.length === 0 && <p className="py-8 text-center text-sm text-text-secondary">{empty}</p>}
        </div>
    );
}
