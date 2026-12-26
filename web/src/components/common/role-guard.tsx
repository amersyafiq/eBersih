"use client";

import { Spinner } from "@/src/components/tailgrids/core/spinner";
import { canAccess, hasWebAccess } from "@/src/lib/access";
import { useCurrentUser } from "@/src/services/api/auth";
import { logout } from "@/src/services/api/auth/action";
import { usePathname, useRouter } from "next/navigation";
import { ReactNode, useEffect } from "react";
import { toast } from "react-toastify";

export default function RoleGuard({ children }: { children: ReactNode }) {
    const pathname = usePathname();
    const router = useRouter();
    const { data: user, isError, refetch } = useCurrentUser();

    // A role with no web pages (Cleaner) must not be redirected, or it loops on /overview
    const noWebAccess = !!user && !hasWebAccess(user.Role);
    const denied = !!user && !noWebAccess && !canAccess(user.Role, pathname);

    useEffect(() => {
        if (denied) router.replace("/overview");
    }, [denied, router]);

    if (noWebAccess || (!user && isError)) {
        toast.error(noWebAccess ? "Cleaner accounts use the eBersih mobile app." : "Couldn't load your account.");
        logout();
    }

    // Render nothing protected until the role is known
    if (!user || denied) return <Spinner className="m-auto mt-20" />;

    return children;
}
