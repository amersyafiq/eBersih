"use client";

import { useQuery } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import CleanerManager from "@/src/components/common/cleaner-manager";
import { Badge } from "@/src/components/tailgrids/core/badge";
import { Card, CardHeader, CardTitle } from "@/src/components/tailgrids/core/card";
import { Spinner } from "@/src/components/tailgrids/core/spinner";
import { request } from "@/src/services/api/request";
import { getIdBySlug } from "@/src/utils/slug";

interface Company {
    companyID: number;
    companyName: string;
    companyRegNo: string;
    companyPhone: string;
    assignedZones: string[];
}

export default function ContractorViewPage() {
    const id = getIdBySlug(useParams<{ slug: string }>().slug);
    const { data, isError } = useQuery({
        queryKey: ["contractor", id],
        queryFn: () => request<Company>(`/api/contractor/company/${id}`),
    });

    if (isError) return <p className="text-text-secondary">Couldn’t load this company.</p>;
    if (!data) return <Spinner className="mx-auto" />;

    return (
        <>
            <Card>
                <CardHeader className="mb-4"><CardTitle>{data.companyName}</CardTitle></CardHeader>
                <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
                    {[["Company ID", data.companyID], ["Registration No.", data.companyRegNo], ["Phone", data.companyPhone]].map(([label, value]) => (
                        <div key={label}>
                            <dt className="text-xs text-text-tertiary">{label}</dt>
                            <dd className="font-semibold text-text-primary">{value}</dd>
                        </div>
                    ))}
                    <div>
                        <dt className="text-xs text-text-tertiary">Zones</dt>
                        <dd className="flex flex-wrap gap-1">{data.assignedZones.map((z) => <Badge key={z} color="primary" size="sm">{z}</Badge>)}</dd>
                    </div>
                </dl>
            </Card>
            <CleanerManager companyId={id} />
        </>
    );
}
