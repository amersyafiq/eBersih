export interface DailyStat {
    date: string;
    completed: number;
    total: number;
    rate: number;
    avgRating: number | null; // 0.00 - 2.00
    ratedCount: number;
    attended: boolean;
}

export interface CleanerReportResponse {
    completionRate: number;
    completionDelta: number | null;
    totalTasks: number;
    completedTasks: number;
    skippedTasks: number;
    avgCleanliness: number | null;
    attendanceRate: number;
    daysAttended: number;
    scheduledDays: number;
    avgActualMins: number | null;
    avgEstimatedMins: number | null;
    ratings: { bersih: number; kurangBersih: number; kotor: number };
    daily: DailyStat[];
}
