"use client";

import { useParams } from "next/navigation";
import { useState } from "react";
import { type ColumnDef, type RowSelectionState } from "@tanstack/react-table";
import PageHeader from "@/src/components/common/page-header";
import { Button } from "@/src/components/tailgrids/core/button";
import { GroupTask, SpaceRow, useGroupTasks, useSpaces, useTaskGroups, useTaskMutation, useTasks } from "@/src/services/api/task";
import FormDialog from "../../_component/form-dialog";
import TableCard from "../../_component/table-card";
import { Checkbox } from "@/src/components/tailgrids/core/checkbox";
import { Badge } from "@/src/components/tailgrids/core/badge";

const NO_LINKS: GroupTask[] = [];
const NO_SPACES: SpaceRow[] = [];

export default function TaskGroupPage() {
    const id = Number(useParams<{ id: string }>().id);
    const { data: groups = [] } = useTaskGroups();
    const { data: tasks = [] } = useTasks();
    const links = useGroupTasks(id);
    const spaces = useSpaces();
    const save = useTaskMutation();
    const [form, setForm] = useState<GroupTask | "new" | null>(null);
    const [selected, setSelected] = useState<RowSelectionState>({});

    const group = groups.find((g) => g.TaskGroupID === id);
    const ids = Object.keys(selected).map(Number);
    const editing = form === "new" ? null : form;

    const linkColumns: ColumnDef<GroupTask>[] = [
        { id: "task", header: "Task", accessorFn: (l) => tasks.find((t) => t.TaskID === l.TaskID)?.TaskName ?? `#${l.TaskID}` },
        { id: "frequency", header: "Frequency", accessorFn: (l) => l.FrequencyType === "Daily" || !l.FrequencyValue ? l.FrequencyType : `${l.FrequencyType} × ${l.FrequencyValue}` },
        { id: "slot", header: "Slot", accessorFn: (l) => l.Slot ?? "—" },
        {
            id: "actions", header: "Action",
            cell: ({ row }) => (
                <div className="flex gap-1.5">
                    <Button appearance="outline" className="h-8 px-2.5 text-xs" onClick={() => setForm(row.original)}>Edit</Button>
                    <Button appearance="outline" className="h-8 px-2.5 text-xs" isDisabled={save.isPending}
                        onClick={() => save.mutate({ path: `/groups/${id}/tasks/${row.original.TaskID}`, method: "DELETE" })}>Remove</Button>
                </div>
            ),
        },
    ];

    const spaceColumns: ColumnDef<SpaceRow>[] = [
        {
            id: "select",
            header: ({ table }) => <Checkbox aria-label="Select all matching spaces" isSelected={table.getIsAllRowsSelected()} isIndeterminate={table.getIsSomeRowsSelected()} onChange={(isSelected) => table.toggleAllRowsSelected(isSelected)} />,
            cell: ({ row }) => <Checkbox aria-label={`Select ${row.original.SpaceCode}`} isSelected={row.getIsSelected()} isDisabled={!row.getCanSelect()} onChange={(isSelected) => row.toggleSelected(isSelected)} />,
        },
        { accessorKey: "SpaceCode", header: "Code" },
        { accessorKey: "SpaceName", header: "Space" },
        {
            id: "type", header: "Type", cell: ({ row }) =>
                <div className="flex flex-wrap gap-1">
                    <span className="text-xs font-medium text-text-primary bg-background-gray-secondary px-2 py-1 rounded">
                        {row.original.SpaceDescription}
                    </span>
                    <span className="text-xs font-medium text-text-primary bg-background-gray-secondary px-2 py-1 rounded">
                        {row.original.SpaceType}
                    </span>
                    <span className="font-mono text-xs font-medium text-text-primary bg-background-gray-secondary px-2 py-1 rounded">
                        {row.original.SpaceArea}m<sup>2</sup>
                    </span>
                    <span className="font-mono text-xs font-medium text-text-primary bg-background-gray-secondary px-2 py-1 rounded">
                        {row.original.SpaceEPU} EPU
                    </span>
                </div>
        },
        {
            id: "location", header: "Location", cell: ({ row }) =>
                <div className="gap-1">
                    <Badge color="purple">{row.original.BlockName}</Badge>
                    <Badge color="sky">{row.original.FloorName}</Badge>
                </div>
        },
        { id: "group", header: "Current Task Group", accessorFn: (s) => groups.find((g) => g.TaskGroupID === s.TaskGroupID)?.TaskGroupName ?? "Unassigned"},
    ];

    const setSpaces = (assign: boolean) =>
        save.mutate({ path: `/groups/${id}/spaces`, method: "PUT", body: { SpaceIDs: ids, Assign: assign } }, { onSuccess: () => setSelected({}) });

    return (
        <div className="mt-6 space-y-5">
            <PageHeader title={group?.TaskGroupName ?? "Task Group"} href="/task" />
            <div className="space-y-5 px-2 lg:px-5">
                <TableCard title="Tasks in this group" data={links.data ?? NO_LINKS} loading={links.isLoading} columns={linkColumns} rowId={(l) => String(l.TaskID)}
                    actions={<Button className="h-9 px-3.5 text-xs" onClick={() => setForm("new")}>+ Assign Task</Button>} />
                <TableCard title="Spaces" data={spaces.data ?? NO_SPACES} loading={spaces.isLoading} columns={spaceColumns} rowId={(s) => String(s.SpaceID)}
                    selection={selected} onSelect={setSelected}
                    actions={<>
                        <Button className="h-9 px-3.5 text-xs" isDisabled={!ids.length || save.isPending} onClick={() => setSpaces(true)}>Assign ({ids.length})</Button>
                        <Button appearance="outline" className="h-9 px-3.5 text-xs" isDisabled={!ids.length || save.isPending} onClick={() => setSpaces(false)}>Unassign</Button>
                    </>} />
            </div>
            {form && (
                <FormDialog title={editing ? "Edit schedule" : "Assign task"} pending={save.isPending} onClose={() => setForm(null)}
                    description="Times is per week or per month, and is ignored for Daily."
                    initial={editing ? { TaskID: String(editing.TaskID), FrequencyType: editing.FrequencyType, FrequencyValue: String(editing.FrequencyValue ?? 1), Slot: editing.Slot ?? "" } : { FrequencyValue: "1" }}
                    fields={[
                        ...(editing ? [] : [{ name: "TaskID", label: "Task", options: tasks.filter((t) => t.IsActive && !links.data?.some((l) => l.TaskID === t.TaskID)).map((t): [string, string] => [String(t.TaskID), t.TaskName]) }]),
                        { name: "FrequencyType", label: "Frequency", options: ["Daily", "Weekly", "Monthly"] },
                        { name: "FrequencyValue", label: "Times", type: "number" as const },
                        { name: "Slot", label: "Slot", options: ["Morning", "Afternoon", "Evening"] },
                    ]}
                    onSubmit={(v) => save.mutate(
                        { path: "/groups/tasks", method: editing ? "PUT" : "POST", body: { TaskGroupID: id, TaskID: Number(v.TaskID), FrequencyType: v.FrequencyType, FrequencyValue: Math.round(Number(v.FrequencyValue)), Slot: v.Slot } },
                        { onSuccess: () => setForm(null) })} />
            )}
        </div>
    );
}
