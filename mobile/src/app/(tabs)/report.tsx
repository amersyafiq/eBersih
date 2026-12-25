import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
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

type PeriodOption = 7 | 14 | 30;

interface DailyStat {
    date: string;
    shortLabel: string;
    completed: number;
    total: number;
    rate: number;
    avgRating: number | null; // 0.00 - 2.00
    attended: boolean;
}

interface CleanerReportMock {
    periodLabel: string;
    completionRate: number;
    completionDelta: string;
    totalTasks: number;
    completedTasks: number;
    skippedTasks: number;
    avgCleanliness: number;
    attendanceRate: number;
    daysAttended: number;
    scheduledDays: number;
    avgActualMins: number;
    avgEstimatedMins: number;
    ratings: {
        bersih: number;       // 2
        kurangBersih: number; // 1
        kotor: number;        // 0
    };
    daily: DailyStat[];
}

const MOCK_REPORTS: Record<PeriodOption, CleanerReportMock> = {
    7: {
        periodLabel: 'Last 7 Days',
        completionRate: 94.1,
        completionDelta: '+3.4%',
        totalTasks: 85,
        completedTasks: 80,
        skippedTasks: 2,
        avgCleanliness: 1.88,
        attendanceRate: 100,
        daysAttended: 6,
        scheduledDays: 6,
        avgActualMins: 13.8,
        avgEstimatedMins: 15.0,
        ratings: { bersih: 68, kurangBersih: 8, kotor: 1 },
        daily: [
            { date: '2026-11-24', shortLabel: 'Tue', completed: 14, total: 15, rate: 93, avgRating: 1.85, attended: true },
            { date: '2026-11-25', shortLabel: 'Wed', completed: 15, total: 15, rate: 100, avgRating: 1.93, attended: true },
            { date: '2026-11-26', shortLabel: 'Thu', completed: 13, total: 14, rate: 93, avgRating: 1.82, attended: true },
            { date: '2026-11-27', shortLabel: 'Fri', completed: 14, total: 15, rate: 93, avgRating: 1.90, attended: true },
            { date: '2026-11-28', shortLabel: 'Sat', completed: 10, total: 11, rate: 91, avgRating: 1.80, attended: true },
            { date: '2026-11-30', shortLabel: 'Mon', completed: 14, total: 15, rate: 93, avgRating: 1.95, attended: true },
        ],
    },
    14: {
        periodLabel: 'Last 14 Days',
        completionRate: 91.6,
        completionDelta: '+2.1%',
        totalTasks: 166,
        completedTasks: 152,
        skippedTasks: 5,
        avgCleanliness: 1.84,
        attendanceRate: 91.7,
        daysAttended: 11,
        scheduledDays: 12,
        avgActualMins: 14.2,
        avgEstimatedMins: 15.1,
        ratings: { bersih: 124, kurangBersih: 19, kotor: 3 },
        daily: [
            { date: '2026-11-17', shortLabel: '17', completed: 12, total: 14, rate: 86, avgRating: 1.75, attended: true },
            { date: '2026-11-18', shortLabel: '18', completed: 14, total: 15, rate: 93, avgRating: 1.85, attended: true },
            { date: '2026-11-19', shortLabel: '19', completed: 13, total: 15, rate: 87, avgRating: 1.78, attended: true },
            { date: '2026-11-20', shortLabel: '20', completed: 14, total: 14, rate: 100, avgRating: 1.92, attended: true },
            { date: '2026-11-21', shortLabel: '21', completed: 9, total: 10, rate: 90, avgRating: 1.80, attended: true },
            { date: '2026-11-23', shortLabel: '23', completed: 10, total: 13, rate: 77, avgRating: 1.70, attended: true },
            { date: '2026-11-24', shortLabel: '24', completed: 14, total: 15, rate: 93, avgRating: 1.85, attended: true },
            { date: '2026-11-25', shortLabel: '25', completed: 15, total: 15, rate: 100, avgRating: 1.93, attended: true },
            { date: '2026-11-26', shortLabel: '26', completed: 13, total: 14, rate: 93, avgRating: 1.82, attended: true },
            { date: '2026-11-27', shortLabel: '27', completed: 14, total: 15, rate: 93, avgRating: 1.90, attended: true },
            { date: '2026-11-28', shortLabel: '28', completed: 10, total: 11, rate: 91, avgRating: 1.80, attended: true },
            { date: '2026-11-30', shortLabel: '30', completed: 14, total: 15, rate: 93, avgRating: 1.95, attended: true },
        ],
    },
    30: {
        periodLabel: 'Last 30 Days',
        completionRate: 90.3,
        completionDelta: '+4.8%',
        totalTasks: 360,
        completedTasks: 325,
        skippedTasks: 11,
        avgCleanliness: 1.81,
        attendanceRate: 92.3,
        daysAttended: 24,
        scheduledDays: 26,
        avgActualMins: 14.5,
        avgEstimatedMins: 15.2,
        ratings: { bersih: 261, kurangBersih: 44, kotor: 7 },
        daily: [
            { date: '2026-11-05', shortLabel: 'W1', completed: 74, total: 84, rate: 88, avgRating: 1.76, attended: true },
            { date: '2026-11-12', shortLabel: 'W2', completed: 79, total: 88, rate: 90, avgRating: 1.80, attended: true },
            { date: '2026-11-19', shortLabel: 'W3', completed: 82, total: 91, rate: 90, avgRating: 1.82, attended: true },
            { date: '2026-11-26', shortLabel: 'W4', completed: 90, total: 97, rate: 93, avgRating: 1.88, attended: true },
        ],
    },
};

function formatShortDate(dateStr: string): string {
    const d = new Date(`${dateStr}T00:00:00`);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-MY', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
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

    const report = MOCK_REPORTS[period];

    const activeBarIndex =
        selectedBarIdx !== null && selectedBarIdx < report.daily.length
            ? selectedBarIdx
            : report.daily.length - 1;

    const activeBar = report.daily[activeBarIndex];

    const ratingSummary = useMemo(() => {
        const total =
            report.ratings.bersih +
            report.ratings.kurangBersih +
            report.ratings.kotor;
        const pct = (count: number) => (total > 0 ? Math.round((count / total) * 100) : 0);
        return {
            total,
            items: [
                {
                    label: 'Bersih (2)',
                    count: report.ratings.bersih,
                    percent: pct(report.ratings.bersih),
                    dotColor: 'bg-emerald-500',
                },
                {
                    label: 'Kurang Bersih (1)',
                    count: report.ratings.kurangBersih,
                    percent: pct(report.ratings.kurangBersih),
                    dotColor: 'bg-amber-500',
                },
                {
                    label: 'Kotor (0)',
                    count: report.ratings.kotor,
                    percent: pct(report.ratings.kotor),
                    dotColor: 'bg-destructive',
                },
            ],
        };
    }, [report]);

    const recentShifts = useMemo(
        () => [...report.daily].reverse().slice(0, 5),
        [report]
    );

    const overallRatingMeta = getRatingMeta(report.avgCleanliness);

    return (
        <SoftBackground className="flex-1" style={{ paddingTop: insets.top }}>
            <ScrollView
                className="flex-1"
                showsVerticalScrollIndicator={false}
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
                            Amer Syafiq • Shift 1 • Zone Z1
                        </Text>
                    </View>
                    <Badge variant="secondary" size="sm" className="mt-1">
                        Pekerja Am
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
                                    {report.periodLabel}
                                </Text>
                            </View>
                        </View>
                        <Badge variant="success" size="sm">
                            {report.completionDelta}
                        </Badge>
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
                                    {report.avgCleanliness.toFixed(2)}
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
                                    Est. {report.avgEstimatedMins}m
                                </Text>
                            </View>
                            <View>
                                <Text weight="bold" className="text-2xl">
                                    {report.avgActualMins}m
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
                        {report.daily.map((item, idx) => {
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