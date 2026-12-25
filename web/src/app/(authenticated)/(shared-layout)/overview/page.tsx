"use client";

import { Card } from "@/src/components/tailgrids/core/card";
import { useCurrentUser } from "@/src/services/api/auth/index";
import { useOverviewStats } from "@/src/services/api/overview";
import OverviewKpi from "./_component/overview-kpi";
import OverviewChart from "./_component/overview-chart";

export default function OverviewPage() {

    const {
        data: user,
        isLoading,
        error,
    } = useCurrentUser()

    const today = new Date().toLocaleDateString('en-CA', {
        timeZone: 'Asia/Kuala_Lumpur'
    });

    const zone_id = user?.zone?.ZoneID ? Number(user.zone.ZoneID) : null;
    const {
        data,
        isLoading: statsLoading,
        error: statsError,
    } = useOverviewStats(today, zone_id, 18);

    return (
        <div className="mt-6 space-y-5">
            {/* Header Section */}
            <div className="px-2 lg:px-6">
                <h1 className="mb-1 text-[28px] leading-8 font-medium text-text-primary">eBERSIH Overview</h1>
                <p className="text-sm leading-5 text-text-tertiary">
                    Track cleaning progress, monitor task, and analyze cleaning performance.
                </p>
            </div>

            <div className="space-y-5 px-2 lg:px-5">
                {!statsLoading && data && (
                    <>
                        <OverviewKpi kpis={data.kpis} />
                        <p>Today's Status</p>
                        <OverviewChart dailyTrend={data.dailyTrend} completionSummary={data.status.completionSummary} />
                    </>
                )
                }
            </div>
        </div>
    );
}