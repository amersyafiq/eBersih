import React, { useState, useEffect, useRef } from 'react';
import { View, ScrollView } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
    Accordion,
    Badge,
    Button,
    Card,
    Dialog,
    Separator,
    Skeleton,
    Text,
    ChevronLeftIcon,
    PlayIcon,
    PauseIcon,
    CheckIcon,
    AlertTriangleIcon,
} from 'panelui-native';
import {
    MapPin,
    SkipForward,
    CheckCircle2,
} from 'lucide-react-native';
import { SoftBackground } from '@/src/components/ui/soft-background';
import { PingDot } from '@/src/components/ui/ping-dot';
import { useTaskDetail, useUpdateTaskAssignment } from '@/src/lib/api/task';
import { TASK_GUIDES } from '@/src/lib/api/task/types';
import { AssignmentStatus, normalizeStatus } from '@/src/lib/utils/status';
import { useCurrentUser } from '@/src/lib/api/auth';
import { isShiftActive } from '@/src/lib/utils/shift';

function formatTimeString(date: Date): string {
    return date.toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
    });
}

function formatDurationSeconds(seconds: number): string {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const SKIP_REASONS = [
    'Room is currently occupied / meeting in progress',
    'Room is locked / no access',
    'Cleaning equipment faulty / out of supplies',
    'Postponed per supervisor instruction',
];

export default function TaskDetailScreen() {
    const { id, date } = useLocalSearchParams<{ id: string; date: string }>();
    const insets = useSafeAreaInsets();
    const router = useRouter();
    const {data: user} = useCurrentUser();

    const scheduleDate = date || new Date().toISOString().split('T')[0];
    const assignId = id ? parseInt(id, 10) : 0;

    // Fetch task from backend via TanStack Query
    const { data: serverTask, isLoading } = useTaskDetail(assignId);
    const { mutate: updateAssignment } = useUpdateTaskAssignment();

    // Canonical DB status + local-only pause state
    const [status, setStatus] = useState<AssignmentStatus>('Pending');
    const [isPaused, setIsPaused] = useState<boolean>(false);
    const [remainingSeconds, setRemainingSeconds] = useState<number>(1200);

    // Time tracking references for DB StartTime / EndTime calculation
    const [startTime, setStartTime] = useState<Date | null>(null);
    const [totalPauseMs, setTotalPauseMs] = useState<number>(0);
    const pauseStartRef = useRef<Date | null>(null);

    // Modal dialogs
    const [completionModalOpen, setCompletionModalOpen] = useState(false);
    const [skipModalOpen, setSkipModalOpen] = useState(false);
    const [skipReason, setSkipReason] = useState(SKIP_REASONS[0]);

    // Computed recorded times for completion summary
    const [recordedTimes, setRecordedTimes] = useState<{
        start: string;
        rawEnd: string;
        adjustedEnd: string;
        pauseFormatted: string;
        activeDurationFormatted: string;
    } | null>(null);

    // Sync initial state when server data arrives
    useEffect(() => {
        if (serverTask) {
            setStatus(normalizeStatus(serverTask.Status));
            setIsPaused(false);

            const durationSecs = (serverTask.EstimatedDuration || 20) * 60;
            setRemainingSeconds(durationSecs);

            if (serverTask.StartTime) {
                const [h, m, s] = serverTask.StartTime.split(':').map((v) => parseInt(v, 10) || 0);
                const d = new Date();
                d.setHours(h, m, s, 0);
                setStartTime(d);
            }
        }
    }, [serverTask]);

    // Ticking countdown timer when In Progress and not locally paused
    useEffect(() => {
        if (status !== 'In Progress' || isPaused) return;

        const interval = setInterval(() => {
            setRemainingSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
        }, 1000);

        return () => clearInterval(interval);
    }, [status, isPaused]);

    if (isLoading) {
        return (
            <SoftBackground className="flex-1" style={{ paddingTop: insets.top }}>
                <View className="p-5 gap-4">
                    <Skeleton className="h-12 w-12 rounded-full" />
                    <Skeleton className="h-8 w-64 rounded-md" />
                    <Skeleton className="h-4 w-40 rounded-md" />
                    <Skeleton className="h-48 w-full rounded-2xl" />
                </View>
            </SoftBackground>
        );
    }

    if (!serverTask) {
        return (
            <SoftBackground className="flex-1 items-center justify-center p-6" style={{ paddingTop: insets.top }}>
                <Text size="lg" weight="bold">Task not found</Text>
                <Button className="mt-4" onPress={() => router.back()}>
                    Go Back
                </Button>
            </SoftBackground>
        );
    }

    const guide = TASK_GUIDES[serverTask.TaskType] || TASK_GUIDES.General;

    const isPending = status === 'Pending';
    const isInProgress = status === 'In Progress';
    const isCompleted = status === 'Completed';
    const isCancelled = status === 'Cancelled';
    // const isActive = isShiftActive(user?.Shift, scheduleDate);
    const isActive = true;

    // 1. Start Task -> DB: "In Progress" + StartTime
    const handleStartTask = () => {
        const now = new Date();
        const startStr = formatTimeString(now);

        setStartTime(now);
        setIsPaused(false);
        setStatus('In Progress');

        updateAssignment({
            assignId,
            data: {
                Status: 'In Progress',
                StartTime: startStr,
            },
        });
    };

    // 2. Pause Task -> Local state only (DB remains "In Progress")
    const handlePauseTask = () => {
        pauseStartRef.current = new Date();
        setIsPaused(true);
    };

    // 3. Resume Task -> Local state only (DB remains "In Progress")
    const handleResumeTask = () => {
        if (pauseStartRef.current) {
            const pauseDiff = Date.now() - pauseStartRef.current.getTime();
            setTotalPauseMs((prev) => prev + pauseDiff);
            pauseStartRef.current = null;
        }
        setIsPaused(false);
    };

    // 4. Complete Task -> DB: "Completed" + StartTime + EndTime (minus local pause duration)
    const handleCompleteTask = () => {
        let finalPauseMs = totalPauseMs;
        if (isPaused && pauseStartRef.current) {
            finalPauseMs += Date.now() - pauseStartRef.current.getTime();
            pauseStartRef.current = null;
            setTotalPauseMs(finalPauseMs);
        }

        const taskStart = startTime || new Date();
        const rawEnd = new Date();

        // Subtract pause duration so ARGA historical median reflects active cleaning time
        const adjustedEnd = new Date(Math.max(taskStart.getTime(), rawEnd.getTime() - finalPauseMs));
        
        const startTimeStr = formatTimeString(taskStart);
        const rawEndTimeStr = formatTimeString(rawEnd);
        const adjustedEndTimeStr = formatTimeString(adjustedEnd);

        const totalPauseSecs = Math.round(finalPauseMs / 1000);
        const pauseFormatted = `${Math.floor(totalPauseSecs / 60)}m ${totalPauseSecs % 60}s`;

        const activeSecs = Math.max(0, Math.round((adjustedEnd.getTime() - taskStart.getTime()) / 1000));
        const activeDurationFormatted = `${Math.floor(activeSecs / 60)}m ${activeSecs % 60}s`;
        const activeDuration = Math.round(activeSecs / 60);
        
        setRecordedTimes({
            start: startTimeStr,
            rawEnd: rawEndTimeStr,
            adjustedEnd: adjustedEndTimeStr,
            pauseFormatted,
            activeDurationFormatted,
        });

        setIsPaused(false);
        setStatus('Completed');

        updateAssignment({
            assignId,
            data: {
                Status: 'Completed',
                StartTime: startTimeStr,
                EndTime: adjustedEndTimeStr,
                EstimatedDuration: activeDuration,
            },
        });

        setCompletionModalOpen(true);
    };

    // 5. Skip Task -> DB: "Cancelled"
    const handleConfirmSkip = () => {
        setSkipModalOpen(false);
        setIsPaused(false);
        setStatus('Cancelled');

        updateAssignment({
            assignId,
            data: {
                Status: 'Cancelled',
            },
        });

        router.back();
    };

    const statusBadgeVariant = isCompleted
        ? 'success'
        : isInProgress && isPaused
        ? 'secondary'
        : isInProgress
        ? 'default'
        : isCancelled
        ? 'destructive'
        : 'outline';

    const statusBadgeLabel =
        isInProgress && isPaused ? 'Paused' : status;

    return (
        <SoftBackground className="flex-1" style={{ paddingTop: insets.top }}>
            {/* Top Bar */}
            <View className="flex-row items-center justify-between px-5 pt-3 pb-2">
                <Button
                    variant="outline"
                    className="shadow-none border-border rounded-full h-14 min-w-14 w-fit px-4.5"
                    size="lg"
                    onPress={() => router.back()}
                >
                    <ChevronLeftIcon size={20} />
                </Button>

                <View className="flex-row items-center gap-2">
                    <Badge variant="secondary" size="md">
                        {serverTask.SpaceCode}
                    </Badge>
                    <Badge variant={statusBadgeVariant} size="md">
                        {statusBadgeLabel}
                    </Badge>
                </View>
            </View>

            <ScrollView
                className="flex-1"
                contentContainerStyle={{
                    paddingTop: 8,
                    paddingBottom: 40,
                    paddingHorizontal: 20,
                    gap: 16,
                }}
            >
                {/* Task Title & Space Header */}
                <View className="gap-1.5 mt-2">
                    <View className="flex-row items-center gap-2">
                        <MapPin size={16} color="currentColor" />
                        <Text size="sm" muted>
                            {serverTask.SpaceName} • {serverTask.FloorName}
                        </Text>
                    </View>
                    <Text weight="bold" className="text-2xl leading-tight">
                        {serverTask.TaskName}
                    </Text>
                    <View className="flex-row items-center gap-2 mt-1">
                        <Badge size="xs" variant="secondary">
                            Category: {serverTask.TaskType}
                        </Badge>
                        <Text size="xs" muted>
                            Est. Duration: {serverTask.EstimatedDuration} mins
                        </Text>
                    </View>
                </View>

                {/* Hero Countdown & Timer Card */}
                <Card className="p-5 gap-4 bg-card border-border items-center">
                    <View className="items-center gap-1">
                        <Text size="xs" muted className="uppercase tracking-widest font-semibold">
                            {isCompleted
                                ? 'Task Completed'
                                : isCancelled
                                ? 'Task Cancelled'
                                : isInProgress && isPaused
                                ? 'Timer Paused'
                                : isInProgress
                                ? 'Remaining Time'
                                : 'Estimated Duration'}
                        </Text>

                        {/* Large Digital Countdown Display */}
                        <Text
                            weight="bold"
                            className={`text-5xl font-mono tabular-nums tracking-wider ${
                                isInProgress && isPaused
                                    ? 'text-amber-500'
                                    : isInProgress
                                    ? 'text-primary'
                                    : isCompleted
                                    ? 'text-emerald-500'
                                    : isCancelled
                                    ? 'text-destructive'
                                    : 'text-foreground'
                            }`}
                        >
                            {isCompleted ? '00:00' : formatDurationSeconds(remainingSeconds)}
                        </Text>

                        {isInProgress && isPaused && (
                            <View className="flex-row items-center gap-1.5 bg-amber-500/10 px-3 py-1 rounded-full mt-1">
                                <PauseIcon size={12} color="#f59e0b" />
                                <Text size="xs" className="text-amber-600 dark:text-amber-400 font-medium">
                                    PAUSED (Excluded from active duration)
                                </Text>
                            </View>
                        )}
                        {isInProgress && !isPaused && (
                            <View className="flex-row items-center gap-1.5 bg-primary/10 px-3 py-1 rounded-full mt-1">
                                <PingDot />
                                <Text size="xs" className="text-primary font-medium">
                                    Timer running
                                </Text>
                            </View>
                        )}
                    </View>

                    {/* Start / Pause / Resume / Complete / Skip Control Buttons */}
                    <View className="w-full gap-2.5 pt-2">
                        {isPending && isActive && (
                            <View className="flex-row gap-2">
                                <Button
                                    size="lg"
                                    className="flex-1 rounded-full"
                                    onPress={handleStartTask}
                                >
                                    <View className="flex-row items-center justify-center gap-2">
                                        <PlayIcon size={18} />
                                        <Text size="base" className="text-white font-semibold">
                                            Start Task
                                        </Text>
                                    </View>
                                </Button>
                                <Button
                                    size="lg"
                                    variant="outline"
                                    className="rounded-full px-5"
                                    onPress={() => setSkipModalOpen(true)}
                                >
                                    <SkipForward size={18} color="currentColor" />
                                </Button>
                            </View>
                        )}

                        {isInProgress && !isPaused && (
                            <View className="gap-2">
                                <View className="flex-row gap-2">
                                    <Button
                                        size="lg"
                                        variant="outline"
                                        className="flex-1 rounded-full"
                                        onPress={handlePauseTask}
                                    >
                                        <View className="flex-row items-center justify-center gap-2">
                                            <PauseIcon size={18} />
                                            <Text size="base" weight="semibold">
                                                Pause
                                            </Text>
                                        </View>
                                    </Button>

                                    <Button
                                        size="lg"
                                        className="flex-1 rounded-full bg-emerald-600"
                                        onPress={handleCompleteTask}
                                    >
                                        <View className="flex-row items-center justify-center gap-2">
                                            <CheckIcon size={18} />
                                            <Text size="base" className="text-white font-semibold">
                                                Complete
                                            </Text>
                                        </View>
                                    </Button>
                                </View>

                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className="self-center"
                                    onPress={() => setSkipModalOpen(true)}
                                >
                                    <Text size="xs" muted>
                                        Skip This Task
                                    </Text>
                                </Button>
                            </View>
                        )}

                        {isInProgress && isPaused && (
                            <View className="gap-2">
                                <View className="flex-row gap-2">
                                    <Button
                                        size="lg"
                                        className="flex-1 rounded-full bg-amber-600"
                                        onPress={handleResumeTask}
                                    >
                                        <View className="flex-row items-center justify-center gap-2">
                                            <PlayIcon size={18} />
                                            <Text size="base" className="text-white font-semibold">
                                                Resume
                                            </Text>
                                        </View>
                                    </Button>

                                    <Button
                                        size="lg"
                                        variant="outline"
                                        className="flex-1 rounded-full border-emerald-600"
                                        onPress={handleCompleteTask}
                                    >
                                        <Text size="base" weight="semibold" className="text-emerald-600">
                                            Complete
                                        </Text>
                                    </Button>
                                </View>

                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className="self-center"
                                    onPress={() => setSkipModalOpen(true)}
                                >
                                    <Text size="xs" muted>
                                        Skip This Task
                                    </Text>
                                </Button>
                            </View>
                        )}

                        {isCompleted && (
                            <View className="w-full gap-2">
                                <Card className="p-3 bg-emerald-500/10 border-emerald-500/30 gap-1.5">
                                    <View className="flex-row items-center gap-2">
                                        <CheckCircle2 size={18} color="#16a34a" />
                                        <Text size="sm" weight="semibold" className="text-emerald-700 dark:text-emerald-300">
                                            Task Completed & Saved
                                        </Text>
                                    </View>
                                    <Text size="xs" muted>
                                        Start: {recordedTimes?.start ?? serverTask.StartTime ?? '--:--'} • End: {recordedTimes?.adjustedEnd ?? serverTask.EndTime ?? '--:--'}
                                    </Text>
                                </Card>
                            </View>
                        )}

                        {isCancelled && (
                            <Card className="p-3 bg-destructive/10 border-destructive/20 gap-1">
                                <Text size="sm" weight="semibold" className="text-destructive">
                                    Task Cancelled (Skipped)
                                </Text>
                            </Card>
                        )}
                    </View>
                </Card>

                {/* SOP Accordion: Steps, Requirements, Expectations, Safety */}
                <View className="gap-2 mt-2">
                    <Text size="sm" weight="semibold" muted className="uppercase tracking-wider">
                        Standard Operating Procedure (SOP)
                    </Text>

                    <Accordion variant="separated" selectionMode="multiple" defaultValue={['steps', 'requirements']}>
                        {/* 1. Steps of Execution */}
                        <Accordion.Item value="steps">
                            <Accordion.Trigger>
                                <Accordion.Title>1. Execution Steps ({guide.steps.length} Steps)</Accordion.Title>
                                <Accordion.Indicator />
                            </Accordion.Trigger>
                            <Accordion.Content>
                                <View className="gap-3 pt-1">
                                    {guide.steps.map((st) => (
                                        <View key={st.stepNumber} className="flex-row gap-3 items-start">
                                            <View className="h-6 w-6 rounded-full bg-primary/10 items-center justify-center mt-0.5">
                                                <Text size="xs" weight="bold" className="text-primary">
                                                    {st.stepNumber}
                                                </Text>
                                            </View>
                                            <View className="flex-1 gap-0.5">
                                                <Text size="sm" weight="semibold">
                                                    {st.title}
                                                </Text>
                                                <Text size="xs" muted>
                                                    {st.description}
                                                </Text>
                                            </View>
                                        </View>
                                    ))}
                                </View>
                            </Accordion.Content>
                        </Accordion.Item>

                        {/* 2. Requirements & PPE */}
                        <Accordion.Item value="requirements">
                            <Accordion.Trigger>
                                <Accordion.Title>2. Requirements & PPE</Accordion.Title>
                                <Accordion.Indicator />
                            </Accordion.Trigger>
                            <Accordion.Content>
                                <View className="gap-2 pt-1">
                                    {guide.requirements.map((item, idx) => (
                                        <View key={idx} className="flex-row items-center gap-2.5">
                                            <View className="h-2 w-2 rounded-full bg-primary" />
                                            <Text size="sm" className="flex-1">
                                                {item}
                                            </Text>
                                        </View>
                                    ))}
                                </View>
                            </Accordion.Content>
                        </Accordion.Item>

                        {/* 3. Quality Expectations */}
                        <Accordion.Item value="expectations">
                            <Accordion.Trigger>
                                <Accordion.Title>3. Quality Standards & Expectations</Accordion.Title>
                                <Accordion.Indicator />
                            </Accordion.Trigger>
                            <Accordion.Content>
                                <View className="gap-2 pt-1">
                                    {guide.expectations.map((item, idx) => (
                                        <View key={idx} className="flex-row items-center gap-2.5">
                                            <CheckCircle2 size={16} color="#16a34a" />
                                            <Text size="sm" className="flex-1">
                                                {item}
                                            </Text>
                                        </View>
                                    ))}
                                </View>
                            </Accordion.Content>
                        </Accordion.Item>

                        {/* 4. Safety Notes */}
                        <Accordion.Item value="safety">
                            <Accordion.Trigger>
                                <Accordion.Title>4. Safety Guidelines</Accordion.Title>
                                <Accordion.Indicator />
                            </Accordion.Trigger>
                            <Accordion.Content>
                                <View className="gap-2 pt-1">
                                    {guide.safetyNotes.map((item, idx) => (
                                        <View key={idx} className="flex-row items-start gap-2.5 bg-destructive/5 p-2 rounded-lg">
                                            <AlertTriangleIcon size={16} />
                                            <Text size="xs" className="flex-1 text-destructive">
                                                {item}
                                            </Text>
                                        </View>
                                    ))}
                                </View>
                            </Accordion.Content>
                        </Accordion.Item>
                    </Accordion>
                </View>
            </ScrollView>

            {/* Task Completed Dialog with Database EndTime Subtraction Breakdown */}
            <Dialog open={completionModalOpen} onOpenChange={setCompletionModalOpen}>
                <Dialog.Content className="gap-4">
                    <View className="items-center gap-2">
                        <View className="h-14 w-14 rounded-full bg-success/15 items-center justify-center">
                            <CheckIcon size={28} color="#16a34a" />
                        </View>
                        <Dialog.Title className="text-xl font-bold text-center">
                            Task Completed!
                        </Dialog.Title>
                        <Dialog.Description className="text-center text-sm">
                            Your work timestamps have been saved with pause time excluded. This task is now ready for supervisor inspection.
                        </Dialog.Description>
                    </View>

                    {recordedTimes && (
                        <Card className="p-3 bg-secondary/30 border-border gap-2">
                            <View className="flex-row justify-between items-center">
                                <Text size="xs" muted>Start Time</Text>
                                <Text size="sm" weight="semibold">{recordedTimes.start}</Text>
                            </View>
                            <View className="flex-row justify-between items-center">
                                <Text size="xs" muted>Actual Finish Time</Text>
                                <Text size="sm" weight="semibold">{recordedTimes.rawEnd}</Text>
                            </View>
                            <View className="flex-row justify-between items-center">
                                <Text size="xs" muted>Pause Duration</Text>
                                <Badge size="xs" variant="secondary" className="text-amber-600">
                                    - {recordedTimes.pauseFormatted}
                                </Badge>
                            </View>
                            <Separator />
                            <View className="flex-row justify-between items-center">
                                <View>
                                    <Text size="xs" weight="bold" className="text-primary">
                                        Saved End Time
                                    </Text>
                                    <Text size="xs" muted className="text-[10px]">
                                        (Finish Time - Pause Duration)
                                    </Text>
                                </View>
                                <Text size="base" weight="bold" className="text-primary">
                                    {recordedTimes.adjustedEnd}
                                </Text>
                            </View>
                            <View className="flex-row justify-between items-center">
                                <Text size="xs" muted>Net Active Duration</Text>
                                <Text size="xs" weight="medium">{recordedTimes.activeDurationFormatted}</Text>
                            </View>
                        </Card>
                    )}

                    <Dialog.Footer className="flex-col gap-2 w-full pt-1">
                        <Button
                            className="w-full"
                            size="lg"
                            onPress={() => {
                                setCompletionModalOpen(false);
                                router.replace({
                                    pathname: '/task/[date]',
                                    params: { date: scheduleDate },
                                });
                            }}
                        >
                            Back to Task List
                        </Button>
                    </Dialog.Footer>
                </Dialog.Content>
            </Dialog>

            {/* Skip Task Reason Dialog */}
            <Dialog open={skipModalOpen} onOpenChange={setSkipModalOpen}>
                <Dialog.Content className="gap-4">
                    <Dialog.Title className="text-lg font-bold">
                        Skip This Task?
                    </Dialog.Title>
                    <Dialog.Description className="text-sm">
                        Please select a reason why this task cannot be completed:
                    </Dialog.Description>

                    <View className="gap-2">
                        {SKIP_REASONS.map((reason) => (
                            <Button
                                key={reason}
                                variant={skipReason === reason ? 'primary' : 'outline'}
                                size="sm"
                                className="justify-start text-left h-auto py-2.5 px-3"
                                onPress={() => setSkipReason(reason)}
                            >
                                <Text
                                    size="xs"
                                    className={skipReason === reason ? 'text-white' : 'text-foreground'}
                                >
                                    {reason}
                                </Text>
                            </Button>
                        ))}
                    </View>

                    <Dialog.Footer className="flex-row justify-end gap-2 pt-2">
                        <Button variant="ghost" onPress={() => setSkipModalOpen(false)}>
                            Cancel
                        </Button>
                        <Button variant="destructive" onPress={handleConfirmSkip}>
                            Confirm Skip
                        </Button>
                    </Dialog.Footer>
                </Dialog.Content>
            </Dialog>
        </SoftBackground>
    );
}
