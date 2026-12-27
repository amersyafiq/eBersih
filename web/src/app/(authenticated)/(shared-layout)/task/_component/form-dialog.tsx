"use client";

import { useState } from "react";
import AppDialog from "@/src/components/common/app-dialog";
import { Button } from "@/src/components/tailgrids/core/button";

export interface Field { name: string; label: string; type?: "number"; options?: (string | [string, string])[]; optional?: boolean }

const INPUT = "mt-1 h-9 w-full rounded-lg border border-card-border bg-card-background px-3 text-sm text-text-primary";

// Mount only while open, so the values start fresh each time
export default function FormDialog({ title, description = "", fields, initial = {}, pending, onSubmit, onClose }: {
    title: string; description?: string; fields: Field[]; initial?: Record<string, string>; pending: boolean;
    onSubmit: (values: Record<string, string>) => void; onClose: () => void;
}) {
    const [values, setValues] = useState(initial);
    const valid = fields.every((f) => f.optional || (f.type === "number" ? Number(values[f.name]) > 0 : values[f.name]?.trim()));

    return (
        <AppDialog open onClose={onClose} title={title} description={description}
            action={<Button size="lg" className="px-3.5 text-sm" isDisabled={!valid || pending} onClick={() => onSubmit(values)}>Save</Button>}>
            {fields.map((f) => {
                const props = { className: INPUT, value: values[f.name] ?? "", onChange: (e: { target: { value: string } }) => setValues({ ...values, [f.name]: e.target.value }) };
                return (
                    <label key={f.name} className="block text-xs font-medium text-text-secondary">
                        {f.label}
                        {f.options ? (
                            <select {...props}>
                                <option value="">Select...</option>
                                {f.options.map((o) => { const [v, text] = Array.isArray(o) ? o : [o, o]; return <option key={v} value={v}>{text}</option>; })}
                            </select>
                        ) : <input {...props} type={f.type ?? "text"} min={0} step="any" />}
                    </label>
                );
            })}
        </AppDialog>
    );
}
