import { useMutation } from "@tanstack/react-query";
import { GARunAllResponse, GARunResponse, RunGAParams } from "./types";
import { toast } from "react-toastify";

export function useRunGA() {
    return useMutation({
        mutationFn: async (payload: RunGAParams): Promise<GARunResponse | GARunAllResponse> => {
            const isAll = payload.zone_id === "all";
            const params = new URLSearchParams({
                include_history: "true", // the convergence chart needs it
                schedule_date: payload.schedule_date.toString(),
                use_restart: String(payload.use_restart),
                crossover_type: payload.crossover_type,
                mutation_type: payload.mutation_type,
                save_to_db: String(payload.save_to_db),
            });

            if (payload.seed !== undefined && payload.seed !== null) {
                params.append("seed", String(payload.seed));
            }

            // /run-all ignores zone_id, but its signature still requires one
            params.append("zone_id", isAll ? "0" : String(payload.zone_id));

            const res = await fetch(`/api/ga/${isAll ? "run-all" : "run"}?${params.toString()}`, {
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
            if ("Results" in data && !data.Success) toast.warning("GA finished, but some zones failed")
            else toast.success("GA Triggered Successfully")
        }
    });
}
