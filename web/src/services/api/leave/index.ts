import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { request } from "../request";

export interface LeaveProps {
    LeaveID: number;
    UserID: number;
    Fullname: string;
    StartDate: string; // YYYY-MM-DD
    EndDate: string;
    LeaveType: string | null;
    Reason: string | null;
    Status: "Pending" | "Approved" | "Rejected";
}

export const useLeaves = (year: number, month: number) =>
    useQuery({ queryKey: ["leave", year, month], queryFn: () => request<LeaveProps[]>(`/api/leave/?year=${year}&month=${month}`) });

export function useDecideLeave() {
    const client = useQueryClient();
    return useMutation({
        mutationFn: ({ id, status }: { id: number; status: "Approved" | "Rejected" }) =>
            request(`/api/leave/${id}`, "PATCH", { Status: status }),
        onSuccess: () => client.invalidateQueries({ queryKey: ["leave"] }),
    });
}
