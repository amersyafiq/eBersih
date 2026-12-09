export interface ZoneOption {
    zoneID: number;
    zoneCode: string;
    zoneName: string;
}

export interface ReportFiltersResponse {
    dates: string[]; // Descending ISO dates from GASchedule, e.g. ["2026-11-30", "2026-11-29"]
    zones: ZoneOption[];
}


// WORKLOAD DISTRIBUTION REPORT
export interface WorkloadReportParams {
    schedule_date: string;
    zone_id?: number | null;
}

export interface CapacityOverall {
    TotalCleaners: number;
    TotalCapacity: number;
    TotalTaskDuration: number;
    UtilizationRatio: number;
}

export interface CapacityPoolBreakdown {
    Cleaners: number;
    ShiftMins: number;
    TotalCapacity: number;
    TotalTaskDuration: number;
    UtilizationRatio: number;
    Feasible: boolean;
}

export interface WorkloadCleanerItem {
    CleanerID: number;
    FullName: string;
    Category: "Pekerja Am" | "Operator Mesin" | string;
    Shift: "1" | "2a" | string;
    ZoneID: number;
    ZoneCode: string;
    ZoneName: string;
    ShiftMins: number;
    TotalAssignedDuration: number;
    AssignedFloors: number[];
    AssignedJobs: string[];
}

export interface WorkloadReportSummary {
    TotalCleaners: number;
    TotalTasks: number;
    TotalAssignedDuration: number;
    AvgWorkload: number;
    StdDevWorkload: number;
}

export interface WorkloadReportResponse {
    ScheduleDate: string;
    ZoneFilter: number | null;
    Zones: ZoneOption[];
    Summary: WorkloadReportSummary;
    Capacity: {
        Overall: CapacityOverall;
        Breakdown: Record<string, CapacityPoolBreakdown>;
    };
    Cleaners: WorkloadCleanerItem[];
}


// GA PERFORMANCE REPORT
export interface GAPerformanceParams {
    schedule_date: string;
    zone_id?: number | null;
}

export interface FitnessHistoryPoint {
    generation: number;
    bestFitness: number;
    avgFitness: number;
    isRestart: boolean;
}

export interface ZonePenalties {
    balance: number;
    travel: number;
    idle: number;
    hard: number;
}

export interface ZoneGAPerformanceItem {
    ScheduleID: number;
    ZoneID: number;
    ZoneCode: string;
    ZoneName: string;
    TotalCleaners: number;
    TotalTasks: number;
    BestFitness: number;
    BestGeneration: number;
    TotalGenerations: number;
    RestartCount: number;
    ExecutionSeconds: number;
    Penalties: ZonePenalties;
    FitnessHistory: FitnessHistoryPoint[];
}

export interface GAPerformanceReportResponse {
    ScheduleDate: string;
    ZoneFilter: number | null;
    Zones: ZoneOption[];
    ZonePerformances: ZoneGAPerformanceItem[];
}
