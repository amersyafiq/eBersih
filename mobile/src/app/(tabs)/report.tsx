import React, { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
    Badge,
    Card,
    Chip,
    Progress,
    Separator,
    Text,
} from 'panelui-native';
import {
    Award,
    CalendarCheck2,
    CheckCircle2,
    ChevronRight,
    Sparkles,
    Timer,
    TrendingUp,
} from 'lucide-react-native';
import { SoftBackground } from '@/src/components/ui/soft-background';
import { useCurrentUser } from '@/src/lib/api/auth';
import { useMyReport } from '@/src/lib/api/report';
import { DailyStat } from '@/src/lib/api/report/types';

type PeriodOption = 7 | 14 | 30;

function formatShortDate(dateStr: string): string {
    const d = new Date(`${dateStr}T00:00:00`);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-MY', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
    });
}

// 30 days is too many bars, so group the shifts by week
function toBars(daily: DailyStat[], period: PeriodOption) {
    const day = (d: string) => new Date(`${d}T00:00:00`);
    if (period !== 30) {
        return daily.map((d) => ({
            ...d,
            shortLabel: period === 7 ? day(d.date).toLocaleDateString('en-MY', { weekday: 'short' }) : String(day(d.date).getDate()),
        }));
    }
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const weeks = new Map<number, DailyStat[]>();
    daily.forEach((d) => {
        const age = Math.floor((today.getTime() - day(d.date).getTime()) / (7 * 86400000));
        weeks.set(age, [...(weeks.get(age) ?? []), d]);
    });
    return [...weeks.values()].map((items, i) => {
        const completed = items.reduce((n, d) => n + d.completed, 0);
        const total = items.reduce((n, d) => n + d.total, 0);
        const rated = items.reduce((n, d) => n + d.ratedCount, 0);
        return {
            ...items[0],
            completed,
            total,
            rate: total ? Math.round((completed / total) * 100) : 0,
            avgRating: rated ? items.reduce((n, d) => n + (d.avgRating ?? 0) * d.ratedCount, 0) / rated : null,
            shortLabel: `W${i + 1}`,
        };
    });
}

function getRatingMeta(score: number | null): { label: string; variant: 'success' | 'secondary' | 'destructive' } {
    if (score === null) return { label: 'Unrated', variant: 'secondary' };
    if (score >= 1.6) return { label: 'Bersih', variant: 'success' };
    if (score >= 1.0) return { label: 'Kurang Bersih', variant: 'secondary' };
    return { label: 'Kotor', variant: 'destructive' };
}

export default function CleanerReportScreen() {
    const insets = useSafeAreaInsets();
    const router = useRouter();

    const [period, setPeriod] = useState<PeriodOption>(7);
    const [selectedBarIdx, setSelectedBarIdx] = useState<number | null>(null);

    const { data: report, isError, error, refetch, isRefetching } = useMyReport(period);
    const { data: user } = useCurrentUser();

    if (!report) {
        return (
            <SoftBackground className="flex-1 items-center justify-center gap-3 px-6" style={{ paddingTop: insets.top }}>
                <Text muted>{isError ? error.message : 'Loading your report...'}</Text>
                {isError && <Chip variant="outline" onPress={() => { void refetch(); }}>Try again</Chip>}
            </SoftBackground>
        );
    }

    const bars = toBars(report.daily, period);
    const activeBarIndex =
        selectedBarIdx !== null && selectedBarIdx < bars.length ? selectedBarIdx : bars.length - 1;
    const activeBar = bars[activeBarIndex];

    const { bersih, kurangBersih, kotor } = report.ratings;
    const rated = bersih + kurangBersih + kotor;
    const ratingSummary = {
        total: rated,
        items: [
            { label: 'Bersih (2)', count: bersih, dotColor: 'bg-emerald-500' },
            { label: 'Kurang Bersih (1)', count: kurangBersih, dotColor: 'bg-amber-500' },
            { label: 'Kotor (0)', count: kotor, dotColor: 'bg-destructive' },
        ].map((r) => ({ ...r, percent: rated ? Math.round((r.count / rated) * 100) : 0 })),
    };

    const recentShifts = [...report.daily].reverse().slice(0, 5);
    const overallRatingMeta = getRatingMeta(report.avgCleanliness);
    const delta = report.completionDelta;

    return (
        <SoftBackground className="flex-1" style={{ paddingTop: insets.top }}>
            <ScrollView
                className="flex-1"
                showsVerticalScrollIndicator={false}
                refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { void refetch(); }} />}
                contentContainerStyle={{
                    paddingTop: 16,
                    paddingBottom: 110,
                    paddingHorizontal: 20,
                    gap: 16,
                }}
            >
                {/* Header */}
                <View className="flex-row items-start justify-between gap-3">
                    <View className="flex-1 gap-0.5">
                        <Text size="xs" muted className="uppercase tracking-wider font-semibold">
                            Work Performance
                        </Text>
                        <Text weight="bold" className="text-2xl">
                            My Report
                        </Text>
                        <Text size="sm" muted>
                            {user?.Fullname} • Shift {user?.Shift ?? '–'} • Zone {user?.zone?.ZoneCode ?? '–'}
                        </Text>
                    </View>
                    <Badge variant="secondary" size="sm" className="mt-1">
                        {user?.Category ?? 'Cleaner'}
                    </Badge>
                </View>

                {/* Period Filter Chips */}
                <View className="flex-row gap-2">
                    {([7, 14, 30] as PeriodOption[]).map((days) => (
                        <Chip
                            key={days}
                            variant="outline"
                            selected={period === days}
                            onPress={() => {
                                setPeriod(days);
                                setSelectedBarIdx(null);
                            }}
                        >
                            {days} Days
                        </Chip>
                    ))}
                </View>

                {/* Hero KPI: Task Completion Rate */}
                <Card className="p-5 bg-card border-border gap-3">
                    <View className="flex-row items-center justify-between">
                        <View className="flex-row items-center gap-2">
                            <View className="h-9 w-9 rounded-full bg-primary/10 items-center justify-center">
                                <TrendingUp size={18} color="#5750F1" />
                            </View>
                            <View>
                                <Text size="sm" weight="semibold">
                                    Task Completion KPI
                                </Text>
                                <Text size="xs" muted>
                                    Last {period} Days
                                </Text>
                            </View>
                        </View>
                        {delta !== null && (
                            <Badge variant={delta >= 0 ? 'success' : 'destructive'} size="sm">
                                {delta >= 0 ? '+' : ''}{delta}%
                            </Badge>
                        )}
                    </View>

                    <View className="flex-row items-baseline justify-between pt-1">
                        <Text weight="bold" className="text-4xl tracking-tight">
                            {report.completionRate.toFixed(1)}%
                        </Text>
                        <Text size="xs" muted>
                            {report.completedTasks} of {report.totalTasks} tasks completed
                        </Text>
                    </View>

                    <Progress value={Math.round(report.completionRate)} />
                </Card>

                {/* Concise 2x2 KPI Grid */}
                <View className="gap-3">
                    <View className="flex-row gap-3">
                        {/* Cleanliness Score */}
                        <Card className="flex-1 p-4 bg-card border-border gap-2">
                            <View className="flex-row items-center justify-between">
                                <Sparkles size={16} color="#16a34a" />
                                <Badge variant={overallRatingMeta.variant} size="xs">
                                    {overallRatingMeta.label}
                                </Badge>
                            </View>
                            <View>
                                <Text weight="bold" className="text-2xl">
                                    {report.avgCleanliness?.toFixed(2) ?? '–'}
                                    <Text size="xs" muted> / 2.0</Text>
                                </Text>
                                <Text size="xs" muted>
                                    Avg Cleanliness
                                </Text>
                            </View>
                        </Card>

                        {/* Shift Attendance */}
                        <Card className="flex-1 p-4 bg-card border-border gap-2">
                            <View className="flex-row items-center justify-between">
                                <CalendarCheck2 size={16} color="#5750F1" />
                                <Text size="xs" muted>
                                    {report.daysAttended}/{report.scheduledDays}d
                                </Text>
                            </View>
                            <View>
                                <Text weight="bold" className="text-2xl">
                                    {Math.round(report.attendanceRate)}%
                                </Text>
                                <Text size="xs" muted>
                                    Shift Attendance
                                </Text>
                            </View>
                        </Card>
                    </View>

                    <View className="flex-row gap-3">
                        {/* Avg Task Time */}
                        <Card className="flex-1 p-4 bg-card border-border gap-2">
                            <View className="flex-row items-center justify-between">
                                <Timer size={16} color="#f59e0b" />
                                <Text size="xs" muted>
                                    Est. {report.avgEstimatedMins ?? '–'}m
                                </Text>
                            </View>
                            <View>
                                <Text weight="bold" className="text-2xl">
                                    {report.avgActualMins ?? '–'}m
                                </Text>
                                <Text size="xs" muted>
                                    Avg Task Duration
                                </Text>
                            </View>
                        </Card>

                        {/* Completed vs Skipped */}
                        <Card className="flex-1 p-4 bg-card border-border gap-2">
                            <View className="flex-row items-center justify-between">
                                <CheckCircle2 size={16} color="#10b981" />
                                <Text size="xs" muted>
                                    {report.skippedTasks} skipped
                                </Text>
                            </View>
                            <View>
                                <Text weight="bold" className="text-2xl">
                                    {report.completedTasks}
                                </Text>
                                <Text size="xs" muted>
                                    Tasks Completed
                                </Text>
                            </View>
                        </Card>
                    </View>
                </View>

                {/* Interactive Daily Completion Bar Chart */}
                <Card className="p-4 bg-card border-border gap-4">
                    <View className="flex-row items-center justify-between">
                        <View>
                            <Text size="sm" weight="semibold">
                                Completion Trend
                            </Text>
                            <Text size="xs" muted>
                                Tap a bar to inspect daily output
                            </Text>
                        </View>
                        {activeBar && (
                            <Badge variant="secondary" size="xs">
                                {period === 30 ? activeBar.shortLabel : formatShortDate(activeBar.date)}
                            </Badge>
                        )}
                    </View>

                    {/* Bar Plot Area */}
                    <View className="h-40 flex-row items-end justify-between gap-1.5 pt-2">
                        {bars.map((item, idx) => {
                            const isSelected = idx === activeBarIndex;
                            const barHeight = Math.max(12, Math.round((item.rate / 100) * 116));

                            return (
                                <Pressable
                                    key={item.date}
                                    onPress={() => setSelectedBarIdx(idx)}
                                    className="flex-1 items-center gap-1.5"
                                >
                                    <Text
                                        size="xs"
                                        weight={isSelected ? 'bold' : 'normal'}
                                        muted={!isSelected}
                                        className="text-[10px]"
                                    >
                                        {item.rate}%
                                    </Text>
                                    <View className="w-full max-w-8 h-[116px] justify-end items-center rounded-md bg-secondary/40 overflow-hidden">
                                        <View
                                            style={{ height: barHeight }}
                                            className={`w-full rounded-t-md ${
                                                isSelected ? 'bg-primary' : 'bg-primary/40'
                                            }`}
                                        />
                                    </View>
                                    <Text
                                        size="xs"
                                        weight={isSelected ? 'semibold' : 'normal'}
                                        muted={!isSelected}
                                        className="text-[10px]"
                                    >
                                        {item.shortLabel}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </View>

                    {/* Selected Bar Detail Strip */}
                    {activeBar && (
                        <>
                            <Separator />
                            <View className="flex-row items-center justify-between">
                                <View>
                                    <Text size="xs" muted>
                                        Completed Tasks
                                    </Text>
                                    <Text size="sm" weight="semibold">
                                        {activeBar.completed} / {activeBar.total} ({activeBar.rate}%)
                                    </Text>
                                </View>
                                <View className="items-end">
                                    <Text size="xs" muted>
                                        Supervisor Rating
                                    </Text>
                                    <Text size="sm" weight="semibold">
                                        {activeBar.avgRating !== null
                                            ? `${activeBar.avgRating.toFixed(2)} / 2.00`
                                            : 'Not rated'}
                                    </Text>
                                </View>
                            </View>
                        </>
                    )}
                </Card>

                {/* Supervisor Quality Breakdown */}
                <Card className="p-4 bg-card border-border gap-3">
                    <View className="flex-row items-center justify-between">
                        <View className="flex-row items-center gap-2">
                            <Award size={16} color="#5750F1" />
                            <Text size="sm" weight="semibold">
                                Cleanliness Inspection Quality
                            </Text>
                        </View>
                        <Text size="xs" muted>
                            {ratingSummary.total} rated
                        </Text>
                    </View>

                    <View className="gap-3">
                        {ratingSummary.items.map((row) => (
                            <View key={row.label} className="gap-1.5">
                                <View className="flex-row items-center justify-between">
                                    <View className="flex-row items-center gap-2">
                                        <View className={`h-2 w-2 rounded-full ${row.dotColor}`} />
                                        <Text size="xs" weight="medium">
                                            {row.label}
                                        </Text>
                                    </View>
                                    <Text size="xs" muted>
                                        {row.count} ({row.percent}%)
                                    </Text>
                                </View>
                                <Progress value={row.percent} />
                            </View>
                        ))}
                    </View>
                </Card>

                {/* Recent Shift History */}
                <Card className="p-4 bg-card border-border gap-3">
                    <View className="flex-row items-center justify-between">
                        <Text size="sm" weight="semibold">
                            Recent Shift History
                        </Text>
                        <Text size="xs" muted>
                            Tap to view tasks
                        </Text>
                    </View>

                    <View className="gap-1">
                        {recentShifts.map((shift, index) => {
                            const meta = getRatingMeta(shift.avgRating);
                            return (
                                <React.Fragment key={shift.date}>
                                    <Pressable
                                        onPress={() =>
                                            router.push({
                                                pathname: '/task/[date]',
                                                params: { date: shift.date },
                                            })
                                        }
                                        className="flex-row items-center justify-between py-2.5"
                                    >
                                        <View className="gap-0.5">
                                            <Text size="sm" weight="semibold">
                                                {formatShortDate(shift.date)}
                                            </Text>
                                            <Text size="xs" muted>
                                                {shift.completed}/{shift.total} tasks • {shift.rate}% done
                                            </Text>
                                        </View>

                                        <View className="flex-row items-center gap-2">
                                            <Badge variant={meta.variant} size="xs">
                                                {shift.avgRating !== null
                                                    ? `${shift.avgRating.toFixed(1)} • ${meta.label}`
                                                    : 'Unrated'}
                                            </Badge>
                                            <ChevronRight size={16} color="#9ca3af" />
                                        </View>
                                    </Pressable>
                                    {index < recentShifts.length - 1 && <Separator />}
                                </React.Fragment>
                            );
                        })}
                    </View>
                </Card>
            </ScrollView>
        </SoftBackground>
    );
}