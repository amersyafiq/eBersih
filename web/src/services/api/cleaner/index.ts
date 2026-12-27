import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { request } from "../request";
import { CleanerProps } from "./types";

const query = (companyId?: number) => (companyId ? `?company_id=${companyId}` : "");

export function useCleaners(companyId?: number) {
    return useQuery<CleanerProps[], Error>({
        queryKey: ["cleaners", "list", companyId],
        queryFn: async () => {
            const res = await fetch(`/api/cleaner/${query(companyId)}`);
            if (res.status === 404) return []; // backend sends 404 for an empty list
            if (!res.ok) throw new Error("Failed to fetch cleaners");
            return res.json();
        },
    });
}

export const useUnassignedCleaners = (enabled: boolean, companyId?: number) =>
    useQuery({ queryKey: ["cleaners", "unassigned", companyId], queryFn: () => request<CleanerProps[]>(`/api/cleaner/unassigned${query(companyId)}`), enabled });

export const useCompanyZones = (companyId?: number) =>
    useQuery({ queryKey: ["cleaners", "zones", companyId], queryFn: () => request<{ ZoneID: number; ZoneCode: string; ZoneName: string }[]>(`/api/cleaner/zones${query(companyId)}`) });

// zoneId null = unassign
export function useAssignCleaner(companyId?: number) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: ({ id, zoneId, shift }: { id: number; zoneId: number | null; shift: string }) =>
            zoneId === null
                ? request(`/api/cleaner/${id}/unassign${query(companyId)}`, "PUT")
                : request(`/api/cleaner/${id}/assign${query(companyId)}`, "PUT", { ZoneID: zoneId, Shift: shift }),
        onSuccess: () => {
            client.invalidateQueries({ queryKey: ["cleaners"] });
            client.invalidateQueries({ queryKey: ["contractor"] });
        },
    });
}
