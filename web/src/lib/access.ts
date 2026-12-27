export type Role = "Facility Admin" | "Contractor";

const ADMIN: Role[] = ["Facility Admin"];
const CONTRACTOR: Role[] = ["Contractor"];
const BOTH: Role[] = [...ADMIN, ...CONTRACTOR];

// Who can see which page. Unlisted pages are Facility Admin only.
// This is for UX; FastAPI's require_role is what protects the data.
const ROUTES: Record<string, Role[]> = {
    "/overview": BOTH,
    "/live": BOTH,
    "/cleaner": CONTRACTOR,
    "/calendar": CONTRACTOR,
    // specific report pages must stay above "/report"
    "/report/contractor-performance": ADMIN,
    "/report/cleaner-performance": CONTRACTOR,
    "/report/attendance": CONTRACTOR,
    "/report": BOTH,
};

export const hasWebAccess = (role?: string) => BOTH.includes(role as Role);

export function canAccess(role: string | undefined, pathname: string) {
    const match = Object.keys(ROUTES).find((r) => pathname === r || pathname.startsWith(r + "/"));
    return (match ? ROUTES[match] : ADMIN).includes(role as Role);
}
