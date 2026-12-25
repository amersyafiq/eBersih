import { useQuery } from "@tanstack/react-query";
import { OverviewDataProps } from "./types";

export function useOverviewStats(target_date: string | null, zone_id: number | null, trend_days: number | null) {
   return useQuery<OverviewDataProps, Error>({
        queryKey: ["overview_data"],
        queryFn: async () => {
            const res = await fetch(`/api/dashboard/overview?${target_date ? `target_date=${target_date}` : ""}&${zone_id ? `zone_id=${zone_id}` : ""}&${trend_days ? `trend_days=${trend_days}` : ""}`);
            if (!res.ok) throw new Error("Failed to fetch current user");
            return (await res.json()) as OverviewDataProps;
        },
        refetchInterval: 15000,
        refetchOnWindowFocus: true,
    })
}