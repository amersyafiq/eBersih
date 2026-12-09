import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner"; // Replace with your toast import if different
import {
    GAPerformanceParams,
    GAPerformanceReportResponse,
    ReportFiltersResponse,
    WorkloadReportParams,
    WorkloadReportResponse,
} from "./types";

export function useReportFilters() {
    return useQuery<ReportFiltersResponse>({
        queryKey: ["report-filters"],
        queryFn: async () => {
            const res = await fetch("/api/report/filters", {
                method: "GET",
            });

            if (!res.ok) {
                const errData = await res.json().catch(() => null);
                throw new Error(
                    errData?.detail || errData?.message || "Failed to load report filters"
                );
            }
            return res.json();
        },
    });
}

export function useWorkloadReport() {
    return useMutation<WorkloadReportResponse, Error, WorkloadReportParams>({
        mutationFn: async (payload: WorkloadReportParams) => {
            const params = new URLSearchParams({
                schedule_date: payload.schedule_date,
            });

            if (payload.zone_id !== undefined && payload.zone_id !== null) {
                params.append("zone_id", String(payload.zone_id));
            }

            const res = await fetch(`/api/report/workload?${params.toString()}`, {
                method: "GET",
            });

            if (!res.ok) {
                const errData = await res.json().catch(() => null);
                throw new Error(
                    errData?.detail || errData?.message || "Failed to load workload report"
                );
            }
            return res.json();
        },
        onSuccess: () => {
            toast.success("Workload report loaded");
        },
        onError: (err) => {
            toast.error(err.message);
        },
    });
}

export function useGAPerformanceReport() {
    return useMutation<GAPerformanceReportResponse, Error, GAPerformanceParams>({
        mutationFn: async (payload: GAPerformanceParams) => {
            const params = new URLSearchParams({
                schedule_date: payload.schedule_date,
            });

            if (payload.zone_id !== undefined && payload.zone_id !== null) {
                params.append("zone_id", String(payload.zone_id));
            }

            const res = await fetch(`/api/report/ga-performance?${params.toString()}`, {
                method: "GET",
            });

            if (!res.ok) {
                const errData = await res.json().catch(() => null);
                throw new Error(
                    errData?.detail || errData?.message || "Failed to load GA performance report"
                );
            }
            return res.json();
        },
        onSuccess: () => {
            toast.success("GA performance report loaded");
        },
        onError: (err) => {
            toast.error(err.message);
        },
    });
}
