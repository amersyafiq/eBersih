import { ShiftStatusPill } from '@/src/components/home/home-time';
import { TaskAccordion } from '@/src/components/task/task-accordion';
import { TaskFilter } from '@/src/components/task/task-filter';
import { TaskHeader } from '@/src/components/task/task-header';
import { TaskProgress } from '@/src/components/task/task-progress';
import { SoftBackground } from '@/src/components/ui/soft-background';
import { useCurrentUser } from '@/src/lib/api/auth';
import { useClockIn, useScheduleTasks } from '@/src/lib/api/task';
import { isShiftActive } from '@/src/lib/utils/shift';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { QrCode } from 'lucide-react-native';
import {
    Accordion,
    Badge,
    Button,
    Card,
    ChevronLeftIcon,
    ClockIcon,
    Dialog,
    Fab,
    Separator,
    Skeleton,
    SlideButton,
    Text,
} from 'panelui-native';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

function getTodayDateString(): string {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function formatDisplayDate(dateStr: string): string {
    const d = new Date(`${dateStr}T00:00:00`);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-MY', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });
}

export default function ScheduleTaskDetailScreen() {
    const { date, space: initialSpaceCode } = useLocalSearchParams<{ date: string; space?: string }>();
    const insets = useSafeAreaInsets();
    const router = useRouter();
    const {data: user} = useCurrentUser();

    const scheduleDate = date || getTodayDateString();
    const today = getTodayDateString();
    const isPast = scheduleDate < today;
    const isToday = scheduleDate === today;
    // const isActive = isShiftActive(user?.Shift, scheduleDate);
    const isActive = true;
    const isSupervisor = user?.Category === 'Penyelia';

    // TanStack Query for cleaner schedule data from backend
    const { data: scheduleData, isLoading, refetch, isRefetching } = useScheduleTasks(scheduleDate);
    const { mutate: clockIn } = useClockIn();

    // Clock in status from DB
    const isClockedIn = scheduleData?.isAttended ?? false;
    const [clockInModalOpen, setClockInModalOpen] = useState(false);

    // Cascading filter state: Block -> Floor -> Space
    const [selectedBlock, setSelectedBlock] = useState<string | null>(null);
    const [selectedFloor, setSelectedFloor] = useState<string | null>(null);
    const [selectedSpace, setSelectedSpace] = useState<string | null>(initialSpaceCode || null);

    // Track whether QR param has already been applied so Reset stays cleared
    const appliedInitialSpaceRef = useRef<string | null>(null);

    const spaces = scheduleData?.spaces || [];

    // Auto-select Block -> Floor -> Space if navigated via QR scan (?space=...)
    useEffect(() => {
        if (!initialSpaceCode || spaces.length === 0) return;
        if (appliedInitialSpaceRef.current === initialSpaceCode) return;

        const matched = spaces.find(
            (s) => s.SpaceCode.toLowerCase() === initialSpaceCode.toLowerCase()
        );
        if (matched) {
            setSelectedBlock(matched.BlockName);
            setSelectedFloor(matched.FloorName);
            setSelectedSpace(matched.SpaceCode);
            appliedInitialSpaceRef.current = initialSpaceCode;
        }
    }, [initialSpaceCode, spaces]);

    // Check if user needs to clock in on today's schedule
    useEffect(() => {
        if (user && !isSupervisor && isToday && scheduleData && !scheduleData.isAttended) {
            setClockInModalOpen(true);
        }
    }, [isToday, scheduleData, user, isSupervisor]);

    // Cascading filter handlers
    const handleSelectBlock = (block: string | null) => {
        setSelectedBlock(block);
        setSelectedFloor(null);
        setSelectedSpace(null);
    };

    const handleSelectFloor = (floor: string | null) => {
        setSelectedFloor(floor);
        setSelectedSpace(null);
    };

    const handleSelectSpace = (spaceCode: string | null) => {
        setSelectedSpace(spaceCode);
    };

    const handleResetFilters = () => {
        setSelectedBlock(null);
        setSelectedFloor(null);
        setSelectedSpace(null);
    };

    const handleClockIn = () => {
        clockIn(scheduleDate, {
            onSuccess: () => {
                setClockInModalOpen(false);
            },
        });
    };

    // Filter spaces progressively and calculate summary statistics
    const { totalTasks, completedTasks, filteredSpaces } = useMemo(() => {
        let total = 0;
        let completed = 0;

        spaces.forEach((s) => {
            s.tasks.forEach((t) => {
                total += 1;
                if ((t.Status || '').toLowerCase() === 'completed') {
                    completed += 1;
                }
            });
        });

        const filtered = spaces.filter((s) => {
            if (selectedBlock && s.BlockName !== selectedBlock) return false;
            if (selectedFloor && s.FloorName !== selectedFloor) return false;
            if (selectedSpace && s.SpaceCode.toLowerCase() !== selectedSpace.toLowerCase()) {
                return false;
            }
            return true;
        });

        return {
            totalTasks: total,
            completedTasks: completed,
            filteredSpaces: filtered,
        };
    }, [spaces, selectedBlock, selectedFloor, selectedSpace]);

    const filterKey = `${selectedBlock ?? 'all'}-${selectedFloor ?? 'all'}-${selectedSpace ?? 'all'}`;

    return (
        <SoftBackground className="flex-1 relative" style={{ paddingTop: insets.top }}>
            {/* Top Navigation Bar */}
            <View
                className="flex-row items-center justify-between px-5 pt-3 pb-2 absolute left-0 right-0 z-10"
                style={{ paddingTop: insets.top }}
            >
                <View className="flex-1 flex-row gap-2 items-center">
                    <Button
                        variant="outline"
                        className="shadow-none border-border rounded-full h-14 min-w-14 w-fit px-4.5"
                        size="lg"
                        onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
                    >
                        <ChevronLeftIcon size={20} />
                    </Button>
                    <ShiftStatusPill />
                </View>
            </View>

            <ScrollView
                className="flex-1"
                contentContainerStyle={{
                    paddingTop: 8,
                    paddingBottom: isToday ? 100 : 40,
                    paddingHorizontal: 20,
                    gap: 16,
                }}
                refreshControl={
                    <RefreshControl refreshing={isRefetching} onRefresh={() => { void refetch(); }} />
                }
            >
                <View className="flex-col ml-auto gap-1">
                    {isClockedIn && (
                        <Badge variant="default" size="sm" className="px-3 py-1">
                            Clocked In
                        </Badge>
                    )}
                    <Badge variant={isToday ? 'default' : 'secondary'} size="sm" className="px-3 py-1">
                        {!isToday ? 'Archived' : isActive ? 'Active' : 'Closed'}
                    </Badge>
                </View>

                {/* Header Information Section */}
                <TaskHeader
                    scheduleData={scheduleData}
                    scheduleDate={scheduleDate}
                    spaces={spaces}
                    totalTasks={totalTasks}
                    formatDisplayDate={formatDisplayDate}
                />

                {/* Progress Card */}
                <TaskProgress
                    totalTasks={totalTasks}
                    completedTasks={isSupervisor ? spaces.flatMap((s) => s.tasks).filter((t) => t.CleanRating != null).length : completedTasks}
                    label={isSupervisor ? 'rated' : 'completed'}
                />

                {/* Loading Skeleton */}
                {isLoading && (
                    <View className="gap-4">
                        <Card className="p-4 gap-3">
                            <Skeleton className="h-6 w-48 rounded-md" />
                            <Skeleton className="h-4 w-32 rounded-md" />
                            <Separator />
                            <Skeleton className="h-16 w-full rounded-md" />
                        </Card>
                    </View>
                )}

                {/* Cascading Block -> Floor -> Space Filter Bar */}
                <TaskFilter
                    spaces={spaces}
                    selectedBlock={selectedBlock}
                    selectedFloor={selectedFloor}
                    selectedSpace={selectedSpace}
                    onSelectBlock={handleSelectBlock}
                    onSelectFloor={handleSelectFloor}
                    onSelectSpace={handleSelectSpace}
                    onResetFilters={handleResetFilters}
                    isLoading={isLoading}
                />

                {/* Empty State */}
                {!isLoading && spaces.length === 0 && (
                    <Card className="p-6 items-center justify-center gap-2 mt-4 bg-card border-border">
                        <ClockIcon size={32} />
                        <Text size="lg" weight="bold">{isSupervisor ? 'Nothing To Rate' : 'No Tasks Scheduled'}</Text>
                        <Text size="sm" muted className="text-center px-4">
                            {isSupervisor ? 'No completed tasks to rate yet on this date.' : 'No cleaning assignments are recorded for you on this date.'}
                        </Text>
                    </Card>
                )}

                {/* Tasks List Grouped By Spaces in Accordion */}
                {!isLoading && filteredSpaces.length > 0 && (
                    <Accordion
                        key={filterKey}
                        variant="ghost"
                        selectionMode="multiple"
                        className="gap-3 mt-1"
                    >
                        {filteredSpaces.map((space) => {
                            const spaceCompletedCount = space.tasks.filter(
                                (t) => (t.Status || '').toLowerCase() === 'completed'
                            ).length;
                            const allCompleted =
                                spaceCompletedCount === space.tasks.length && space.tasks.length > 0;

                            return (
                                <TaskAccordion
                                    key={space.SpaceCode}
                                    space={space}
                                    allCompleted={allCompleted}
                                    spaceCompletedCount={spaceCompletedCount}
                                    scheduleDate={scheduleDate}
                                    isPast={isPast}
                                    isClockedIn={isClockedIn}
                                    isActive={isActive}
                                    setClockInModalOpen={setClockInModalOpen}
                                />
                            );
                        })}
                    </Accordion>
                )}
            </ScrollView>

            {/* PanelUI FAB for Scanning Room QR Code */}
            {!isLoading && (
                <Fab
                    placement="bottom-right"
                    size="lg"
                    icon={<QrCode size={20} color="white" />}
                    accessibilityLabel="Scan Room QR Code"
                    onPress={() => {
                        router.push({
                            pathname: '/task/scan-qr',
                            params: { date: scheduleDate },
                        });
                    }}
                />
            )}

            {/* Clock-in Prompt Dialog Window with PanelUI SlideButton */}
            <Dialog open={clockInModalOpen} onOpenChange={setClockInModalOpen}>
                <Dialog.Content className="gap-5">
                    <View className="items-center gap-2">
                        <View className="h-14 w-14 rounded-full bg-primary/10 items-center justify-center">
                            <ClockIcon size={28} />
                        </View>
                        <Dialog.Title className="text-xl text-center font-bold">
                            Attendance Required
                        </Dialog.Title>
                        <Dialog.Description className="text-center text-sm">
                            Please confirm your attendance (Clock In) to unlock today&apos;s cleaning tasks.
                        </Dialog.Description>
                    </View>

                    <Card className="p-3 bg-secondary/40 border-border gap-2">
                        <View className="flex-row justify-between items-center">
                            <Text size="sm" muted>Shift Date</Text>
                            <Text size="sm" weight="semibold">{scheduleDate}</Text>
                        </View>
                        <View className="flex-row justify-between items-center">
                            <Text size="sm" muted>Working Hours</Text>
                            <Badge size="xs" variant="secondary">07:30 AM - 04:30 PM</Badge>
                        </View>
                        <View className="flex-row justify-between items-center">
                            <Text size="sm" muted>Assigned Zone</Text>
                            <Text size="sm" weight="medium">
                                {scheduleData?.ZoneCode || 'Assigned Zone'}
                            </Text>
                        </View>
                    </Card>

                    {/* PanelUI SlideButton Component */}
                    <View className="w-full pt-1">
                        <SlideButton size="lg" onComplete={handleClockIn}>
                            <SlideButton.Label>Slide to Clock In</SlideButton.Label>
                        </SlideButton>
                    </View>

                    <Dialog.Footer className="flex-row justify-center">
                        <Button
                            variant="ghost"
                            size="sm"
                            onPress={() => setClockInModalOpen(false)}
                        >
                            View Only (Read Mode)
                        </Button>
                    </Dialog.Footer>
                </Dialog.Content>
            </Dialog>
        </SoftBackground>
    );
}
