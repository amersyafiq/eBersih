import { ReactNode } from "react";

const Icon = ({ children }: { children: ReactNode }) => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {children}
    </svg>
);

export const WorkloadIcon = () => <Icon><path d="M4 20h16M7 16v-5M12 16V4M17 16V8" /></Icon>;
export const GaIcon = () => <Icon><path d="M7 3c0 6 10 6 10 12v6M17 3c0 6-10 6-10 12v6M8.5 7h7M8.5 17h7" /></Icon>;
export const ContractorReportIcon = () => <Icon><path d="M4 21V5l8-2v18M12 9h8v12M2 21h20M7 8h2M7 12h2M7 16h2M16 13h1M16 17h1" /></Icon>;
export const RatingIcon = () => <Icon><path d="m12 3 2.7 5.6 6.1.8-4.5 4.3 1.1 6.1-5.4-3-5.4 3 1.1-6.1-4.5-4.3 6.1-.8z" /></Icon>;
export const AttendanceIcon = () => <Icon><path d="M4 6h16v15H4zM8 3v5M16 3v5M4 11h16M9 16l2 2 4-4" /></Icon>;
export const CleanerIcon = () => <Icon><path d="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c0-4 3-6 7-6s4 1 4 1M15 18l2 2 5-5" /></Icon>;
