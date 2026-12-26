import { useQuery } from "@tanstack/react-query";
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
