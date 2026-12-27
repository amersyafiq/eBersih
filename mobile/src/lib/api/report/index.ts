import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/src/lib/api/client';
import { CleanerReportResponse } from './types';

export function useMyReport(days: number) {
    return useQuery({
        queryKey: ['cleaner_report', days],
        queryFn: ({ signal }) => apiClient<CleanerReportResponse>(`/me/report?days=${days}`, { signal }),
    });
}
