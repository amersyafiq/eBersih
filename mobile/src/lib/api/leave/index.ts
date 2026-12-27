import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/src/lib/api/client';
import { LeaveCreatePayload, LeaveResponse } from './types';

export function useMyLeave() {
    return useQuery({
        queryKey: ['cleaner_leave'],
        queryFn: ({ signal }) => apiClient<LeaveResponse[]>('/me/leave', { signal }),
    });
}

export function useCreateLeave() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (data: LeaveCreatePayload) =>
            apiClient<{ LeaveID: number }>('/me/leave', { method: 'POST', body: JSON.stringify(data) }),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['cleaner_leave'] }),
    });
}

export function useCancelLeave() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (leaveId: number) => apiClient<void>(`/me/leave/${leaveId}`, { method: 'DELETE' }),
        onSettled: () => queryClient.invalidateQueries({ queryKey: ['cleaner_leave'] }),
    });
}
