"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { CurrentUserProps } from "@/src/services/api/auth/types";

export function useCurrentUser() {
  const router = useRouter();
  const query = useQuery<CurrentUserProps, Error>({
    queryKey: ["currentUser"],
    queryFn: async () => {
      const res = await fetch("/api/user/me");
      if (!res.ok) throw new Error(String(res.status));
      return (await res.json()) as CurrentUserProps;
    },
    staleTime: 5 * 60 * 1000,
    retry: (count, error) => error.message !== "401" && count < 2,
  });

  // Only a dead session goes to login; other errors can be retried
  useEffect(() => {
    if (query.error?.message === "401") router.replace("/");
  }, [query.error, router]);

  return query;
}
