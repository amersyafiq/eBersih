export interface HomeStatsResponse {
    taskCompleted: number;
}

export interface CleanerSchedulesResponse {
    ScheduleDate: string;
    ZoneCode: string;
    isToday: boolean;
    isAttended: boolean;
    taskCount: number;
    spaceCount: number;
}