import { Card } from "@/src/components/tailgrids/core/card";
import { Kpis } from "@/src/services/api/overview/types";


const KPI_LABELS: Record<string, string> = {
    taskCompletionRate: "Task Completion Rate",
    activeCleaners: "Active Cleaners",
    avgCleanlinessScore: "Average Cleanliness Score",
    avgTaskDurationMins: "Average Task Duration (Mins)",
};

export default function OverviewKpi({ kpis }: { kpis: Kpis }) {
    return (
        <Card>
            <div className="grid grid-cols-1 justify-between gap-6 divide-border-primary sm:grid-cols-2 lg:grid-cols-4 lg:gap-0 lg:divide-x lg:divide-y-0">
                {Object.entries(kpis).map(([key, val]) => {
                    // Check if 'value' exists (for standard metrics) or fall back to 'totalActive' (for activeCleaners)
                    const mainValue = "value" in val ? val.value : val.totalActive;
                    const changePercent = "changePercent" in val ? val.changePercent : val.attendanceRate;

                    return (
                        <div key={key} className="first:pl-0 last:pr-0 lg:px-6">
                            <p className="text-sm font-medium text-text-secondary">
                                {KPI_LABELS[key] || key}
                            </p>
                            <div className="mt-2 flex items-center justify-between lg:mt-4">
                                <h2 className="text-xl font-semibold text-text-primary md:text-2xl md:leading-8">
                                    {mainValue}
                                </h2>
                                <span className="flex items-center gap-1 text-sm font-medium text-green-500">
                                    {changePercent}%
                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="none">
                                        <path d="M8 13.3332L8 2.6665M4 6.6665L8 2.6665L12 6.6665" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
                                    </svg>
                                </span>
                            </div>
                        </div>
                    );
                })}
            </div>
        </Card>
    );
}