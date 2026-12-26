import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { request } from "../request";
import { CleanerProps } from "./types";

export function useCleaners() {
    return useQuery<CleanerProps[], Error>({
        queryKey: ["cleaners"],
        queryFn: async () => {
            const res = await fetch("/api/cleaner/");
            if (res.status === 404) return []; // backend sends 404 for an empty list
            if (!res.ok) throw new Error("Failed to fetch cleaners");
            return res.json();
        },
    });
}

export const useUnassignedCleaners = (enabled: boolean) =>
    useQuery({ queryKey: ["cleaners", "unassigned"], queryFn: () => request<CleanerProps[]>("/api/cleaner/unassigned"), enabled });

export const useCompanyZones = () =>
    useQuery({ queryKey: ["cleaners", "zones"], queryFn: () => request<{ ZoneID: number; ZoneCode: string; ZoneName: string }[]>("/api/cleaner/zones") });

// zoneId null = unassign
export function useAssignCleaner() {
    const client = useQueryClient();
    return useMutation({
        mutationFn: ({ id, zoneId }: { id: number; zoneId: number | null }) =>
            zoneId === null
                ? request(`/api/cleaner/${id}/unassign`, "PUT")
                : request(`/api/cleaner/${id}/assign`, "PUT", { ZoneID: zoneId }),
        onSuccess: () => client.invalidateQueries({ queryKey: ["cleaners"] }),
    });
}
