export interface KpiMetric {
    value: number;
    previousValue: number;
    changePercent: number;
}

export interface ActiveCleanersKpi {
    onDuty: number;
    totalActive: number;
    onLeave: number;
    attendanceRate: number;
}

export interface Kpis {
    taskCompletionRate: KpiMetric;
    activeCleaners: ActiveCleanersKpi;
    avgCleanlinessScore: KpiMetric;
    avgTaskDurationMins: KpiMetric;
}

export interface CompletionSummary {
    totalTasks: number;
    completedTasks: number;
    inProgressTasks: number;
    cancelledTasks: number;
    completionRate: number;
}

export interface Status {
    completionSummary: CompletionSummary;
    topBlocks: unknown[]; // Replace with specific item type when populated
    topCleaners: unknown[]; // Replace with specific item type when populated
}

export interface DailyTrendItem {
    date: string; // Serialized ISO date string from Python date/datetime
    completedTasks: number;
    totalTasks: number;
    completionRate: number;
}

export interface RatingDistributionItem {
    label: "Bersih" | "Kurang Bersih" | "Kotor" | string;
    ratingValue: number;
    count: number;
    percentage: number;
}

export interface AttentionNeededItem {
    assignID: number;
    spaceCode: string;
    spaceName: string;
    blockCode: string;
    floorName: string;
    taskName: string;
    cleanerName: string;
    status: "Pending" | "In Progress" | "Completed" | string;
    cleanRating: number | null;
    reason: string;
}

export interface OverviewDataProps {
    role: string;
    targetDate: string;
    scopedZoneCount: number;
    kpis: Kpis;
    status: Status;
    dailyTrend: DailyTrendItem[];
    ratingDistribution: RatingDistributionItem[];
    attentionNeeded: AttentionNeededItem[];
}
