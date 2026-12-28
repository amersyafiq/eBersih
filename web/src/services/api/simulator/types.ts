import { CalendarDate } from "@internationalized/date";

export type CrossoverType = "two_point" | "uniform";
export type MutationType = "neighbor" | "random";

export interface RunGAParams {
    zone_id: number | "all";
    schedule_date: CalendarDate; // "YYYY-MM-DD"
    use_restart: boolean;
    crossover_type: CrossoverType;
    mutation_type: MutationType;
    seed?: number | null;
    save_to_db: boolean;
}

export interface GASettings {
    UseRestart: boolean;
    CrossoverType: CrossoverType;
    MutationType: MutationType;
    PopulationSize: number;
    MaxGenerations: number;
    Seed: number | null;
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

export interface FitnessBreakdown {
    hard_penalty: number;
    balance_penalty: number;
    travel_penalty: number;
    idle_penalty: number;
    violations: number;
}

export interface FitnessHistoryPoint {
    generation: number;
    best_fitness: number;
    avg_fitness: number;
    is_restart: boolean;
}

export interface CleanerScheduleResult {
    CleanerID: number;
    FullName: string;
    Category: "Pekerja Am" | "Operator Mesin" | string;
    Shift: "1" | "2a" | string;
    TotalAssignedDuration: number;
    AssignedFloors: number[];
    AssignedJobs: string[];
}

export interface GARunResponse {
    ZoneID: number;
    Success: true;
    ScheduleID: number | null;
    Time: string;
    ExecutionSeconds: number;
    Settings: GASettings;
    BestGeneration: number;
    TotalGenerations: number;
    RestartCount: number;
    Fitness: number;
    Capacity: {
        Overall: CapacityOverall;
        Breakdown: Record<string, CapacityPoolBreakdown>;
    };
    FitnessBreakdown: FitnessBreakdown;
    Violations: number;
    UnassignedJobs: string[];
    FitnessHistory: FitnessHistoryPoint[];
    Cleaners: CleanerScheduleResult[];
}

export interface GAZoneFailure {
    ZoneID: number;
    Success: false;
    Error: string;
}

export interface GARunAllResponse {
    Success: boolean;
    MaxWorker: number;
    Results: (GARunResponse | GAZoneFailure)[];
}
