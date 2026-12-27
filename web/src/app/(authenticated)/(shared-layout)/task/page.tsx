"use client";

import Link from "next/link";
import { useState } from "react";
import { type ColumnDef } from "@tanstack/react-table";
import PageHeader from "@/src/components/common/page-header";
import { Button, buttonStyles } from "@/src/components/tailgrids/core/button";
import { Task, TaskGroup, useSpaces, useTaskGroups, useTaskMutation, useTasks } from "@/src/services/api/task";
import FormDialog, { Field } from "./_component/form-dialog";
import TableCard from "./_component/table-card";

const GROUP_FIELDS: Field[] = [{ name: "TaskGroupName", label: "Group name" }, { name: "Description", label: "Description (optional)", optional: true }];
const TASK_FIELDS: Field[] = [
    { name: "TaskName", label: "Task name" },
    { name: "TaskType", label: "Type", options: ["General", "Washroom", "Specialized"] },
    { name: "RequiredCategory", label: "Cleaner category", options: ["Pekerja Am", "Operator Mesin"] },
    { name: "DurationBasis", label: "Duration basis", options: [["Fixed", "Fixed (minutes)"], ["Area", "Area (minutes per m²)"]] },
    { name: "DurationValue", label: "Duration value", type: "number" },
];
const NO_TASKS: Task[] = [];
const NO_GROUPS: TaskGroup[] = [];

export default function TaskPage() {
    const [tab, setTab] = useState<"groups" | "tasks">("groups");
    const [adding, setAdding] = useState(false);
    const tasks = useTasks();
    const groups = useTaskGroups();
    const { data: spaces = [] } = useSpaces();
    const save = useTaskMutation();
    const isGroups = tab === "groups";

    const groupColumns: ColumnDef<TaskGroup>[] = [
        { accessorKey: "TaskGroupName", header: "Task Group" },
        { accessorFn: (g) => g.Description ?? "—", id: "description", header: "Description" },
        { id: "spaces", header: "Spaces", cell: ({ row }) => spaces.filter((s) => s.TaskGroupID === row.original.TaskGroupID).length },
        {
            id: "actions", header: "Action",
            cell: ({ row }) => <Link href={`/task/group/${row.original.TaskGroupID}`} className={buttonStyles({ appearance: "outline", className: "h-8 px-2.5 text-xs" })}>Tasks & spaces</Link>,
        },
    ];
    const taskColumns: ColumnDef<Task>[] = [
        { accessorKey: "TaskName", header: "Task" },
        { accessorKey: "TaskType", header: "Type" },
        { accessorKey: "RequiredCategory", header: "Category" },
        { id: "duration", header: "Duration", accessorFn: (t) => `${t.DurationValue} ${t.DurationBasis === "Area" ? "min/m²" : "min"}` },
    ];

    const actions = <Button className="h-9 px-3.5 text-xs" onClick={() => setAdding(true)}>+ Add {isGroups ? "Task Group" : "Task"}</Button>;

    return (
        <div className="mt-6 space-y-5">
            <PageHeader title="Manage Task" href="/task" />
            <div className="space-y-4 px-2 lg:px-5">
                <div className="flex gap-2">
                    {(["groups", "tasks"] as const).map((t) => (
                        <Button key={t} appearance={tab === t ? "fill" : "outline"} className="h-9 px-4 text-sm" onClick={() => setTab(t)}>
                            {t === "groups" ? "Task Groups" : "Tasks"}
                        </Button>
                    ))}
                </div>
                {isGroups
                    ? <TableCard key="groups" title="Task Groups" data={groups.data ?? NO_GROUPS} loading={groups.isLoading} columns={groupColumns} actions={actions} rowId={(g) => String(g.TaskGroupID)} />
                    : <TableCard key="tasks" title="Tasks" data={tasks.data ?? NO_TASKS} loading={tasks.isLoading} columns={taskColumns} actions={actions} rowId={(t) => String(t.TaskID)} />}
            </div>
            {adding && (
                <FormDialog title={isGroups ? "New task group" : "New task"} fields={isGroups ? GROUP_FIELDS : TASK_FIELDS} pending={save.isPending} onClose={() => setAdding(false)}
                    onSubmit={(v) => save.mutate(
                        { path: isGroups ? "/groups/" : "/", method: "POST", body: isGroups ? v : { ...v, DurationValue: Number(v.DurationValue) } },
                        { onSuccess: () => setAdding(false) })} />
            )}
        </div>
    );
}
