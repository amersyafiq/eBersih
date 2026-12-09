import { useMutation } from "@tanstack/react-query";
import { RunGAParams } from "./types";
import { toast } from "react-toastify";

export function useRunGA() {
    return useMutation({
        mutationFn: async (payload: RunGAParams) => {
            const params = new URLSearchParams({
                zone_id: String(payload.zone_id),
                schedule_date: payload.schedule_date.toString(),
                use_restart: String(payload.use_restart),
                crossover_type: payload.crossover_type,
                mutation_type: payload.mutation_type,
                save_to_db: String(payload.save_to_db),
            });

            if (payload.seed !== undefined && payload.seed !== null) {
                params.append("seed", String(payload.seed));
            }

            const res = await fetch(`/api/ga/run?${params.toString()}`, {
                method: "POST",
                headers: {
                    "X-API-KEY": "67b09141-e39e-4e86-a729-fc45940c93e3",
                },
            });

            if (!res.ok) {
                const errData = await res.json().catch(() => null);
                throw new Error(errData?.detail || errData?.message || "Failed to trigger GA");
            }
            return res.json();
        },
        onSuccess: async (data) => {
            toast.success("GA Triggered Successfully")
        }
    });
}
