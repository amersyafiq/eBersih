import React, { useMemo, useState } from 'react';
import {
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    TextInput,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
    Badge,
    Button,
    Card,
    ChevronLeftIcon,
    Chip,
    Dialog,
    Separator,
    Text,
} from 'panelui-native';
import {
    AlertCircle,
    CalendarDays,
    CheckCircle2,
    ClipboardList,
    Clock,
    Send,
    Trash2,
} from 'lucide-react-native';
import { SoftBackground } from '@/src/components/ui/soft-background';

type LeaveType = 'Annual' | 'Medical' | 'Emergency';
type LeaveStatus = 'Pending' | 'Approved' | 'Rejected';
type StatusFilter = 'All' | LeaveStatus;

interface LeaveApplication {
    leaveID: number;
    leaveType: LeaveType;
    startDate: string; // YYYY-MM-DD
    endDate: string;   // YYYY-MM-DD
    days: number;
    reason: string;
    status: LeaveStatus;
    createdAt: string;
    reviewedBy?: string | null;
}

const LEAVE_TYPES: LeaveType[] = ['Annual', 'Medical', 'Emergency'];

const REASON_PRESETS: Record<LeaveType, string[]> = {
    Annual: ['Family matter', 'Personal rest', 'Hometown visit'],
    Medical: ['Clinic appointment', 'Medical check-up', 'Fever / Unwell (MC)'],
    Emergency: ['Family emergency', 'Urgent household issue', 'Transport breakdown'],
};

const INITIAL_MOCK_APPLICATIONS: LeaveApplication[] = [
    {
        leaveID: 104,
        leaveType: 'Annual',
        startDate: '2026-12-14',
        endDate: '2026-12-15',
        days: 2,
        reason: 'Attending sister wedding ceremony in Melaka.',
        status: 'Pending',
        createdAt: '2026-12-08',
        reviewedBy: null,
    },
    {
        leaveID: 103,
        leaveType: 'Medical',
        startDate: '2026-11-23',
        endDate: '2026-11-23',
        days: 1,
        reason: 'Fever and clinic appointment (MC attached).',
        status: 'Approved',
        createdAt: '2026-11-22',
        reviewedBy: 'En. Hafiz (Contractor Admin)',
    },
    {
        leaveID: 102,
        leaveType: 'Emergency',
        startDate: '2026-11-11',
        endDate: '2026-11-11',
        days: 1,
        reason: 'Urgent family matter at home.',
        status: 'Approved',
        createdAt: '2026-11-11',
        reviewedBy: 'En. Hafiz (Contractor Admin)',
    },
    {
        leaveID: 101,
        leaveType: 'Annual',
        startDate: '2026-10-19',
        endDate: '2026-10-21',
        days: 3,
        reason: 'Personal holiday trip.',
        status: 'Rejected',
        createdAt: '2026-10-15',
        reviewedBy: 'En. Hafiz (Contractor Admin)',
    },
];

function formatLocalDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function addDays(base: Date, offset: number): string {
    const d = new Date(base);
    d.setDate(d.getDate() + offset);
    return formatLocalDate(d);
}

function formatReadableDate(dateStr: string): string {
    const d = new Date(`${dateStr}T00:00:00`);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-MY', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
}

function calculateInclusiveDays(startStr: string, endStr: string): number {
    const start = new Date(`${startStr}T00:00:00`);
    const end = new Date(`${endStr}T00:00:00`);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) return 0;
    const diffMs = end.getTime() - start.getTime();
    if (diffMs < 0) return -1;
    return Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1;
}

function getStatusBadgeVariant(
    status: LeaveStatus
): 'success' | 'secondary' | 'destructive' {
    if (status === 'Approved') return 'success';
    if (status === 'Rejected') return 'destructive';
    return 'secondary';
}

export default function CleanerRequestScreen() {
    const insets = useSafeAreaInsets();

    // Toggle between Leave Request Form and Applications List
    const [showApplications, setShowApplications] = useState(false);

    // Mock applications state
    const [applications, setApplications] = useState<LeaveApplication[]>(
        INITIAL_MOCK_APPLICATIONS
    );
    const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');

    // Form state
    const today = useMemo(() => new Date(), []);
    const [leaveType, setLeaveType] = useState<LeaveType>('Annual');
    const [startDate, setStartDate] = useState<string>(() => addDays(today, 1));
    const [endDate, setEndDate] = useState<string>(() => addDays(today, 1));
    const [reason, setReason] = useState<string>('');
    const [formError, setFormError] = useState<string | null>(null);

    // Confirmation modal
    const [successModalOpen, setSuccessModalOpen] = useState(false);
    const [lastSubmitted, setLastSubmitted] = useState<LeaveApplication | null>(null);

    const requestedDays = useMemo(
        () => calculateInclusiveDays(startDate, endDate),
        [startDate, endDate]
    );

    const pendingCount = useMemo(
        () => applications.filter((a) => a.status === 'Pending').length,
        [applications]
    );

    const filteredApplications = useMemo(() => {
        if (statusFilter === 'All') return applications;
        return applications.filter((a) => a.status === statusFilter);
    }, [applications, statusFilter]);

    const applyDatePreset = (startOffset: number, endOffset: number) => {
        setStartDate(addDays(today, startOffset));
        setEndDate(addDays(today, endOffset));
        setFormError(null);
    };

    const handleSubmit = () => {
        const datePattern = /^\d{4}-\d{2}-\d{2}$/;
        if (!datePattern.test(startDate.trim()) || !datePattern.test(endDate.trim())) {
            setFormError('Please enter valid dates using YYYY-MM-DD format.');
            return;
        }
        if (requestedDays <= 0) {
            setFormError('End date must be on or after the start date.');
            return;
        }
        if (reason.trim().length < 5) {
            setFormError('Please provide a brief reason (at least 5 characters).');
            return;
        }

        const newApplication: LeaveApplication = {
            leaveID: Date.now(),
            leaveType,
            startDate: startDate.trim(),
            endDate: endDate.trim(),
            days: requestedDays,
            reason: reason.trim(),
            status: 'Pending',
            createdAt: formatLocalDate(new Date()),
            reviewedBy: null,
        };

        setApplications((prev) => [newApplication, ...prev]);
        setLastSubmitted(newApplication);
        setReason('');
        setFormError(null);
        setSuccessModalOpen(true);
    };

    const handleCancelPending = (leaveID: number) => {
        setApplications((prev) => prev.filter((item) => item.leaveID !== leaveID));
    };

    // -------------------------------------------------------------------------
    // VIEW 2: Submitted Applications Screen (opened via "Applications" button)
    // -------------------------------------------------------------------------
    if (showApplications) {
        return (
            <SoftBackground className="flex-1" style={{ paddingTop: insets.top }}>
                {/* Top Header */}
                <View className="flex-row items-center justify-between px-5 pt-3 pb-2">
                    <View className="flex-row items-center gap-3">
                        <Button
                            variant="outline"
                            size="lg"
                            className="shadow-none border-border rounded-full h-12 min-w-12 w-fit px-3.5"
                            onPress={() => setShowApplications(false)}
                        >
                            <ChevronLeftIcon size={20} />
                        </Button>
                        <View>
                            <Text weight="bold" className="text-xl">
                                My Applications
                            </Text>
                            <Text size="xs" muted>
                                {applications.length} total • {pendingCount} pending review
                            </Text>
                        </View>
                    </View>
                </View>

                <ScrollView
                    className="flex-1"
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={{
                        paddingTop: 12,
                        paddingBottom: 110,
                        paddingHorizontal: 20,
                        gap: 14,
                    }}
                >
                    {/* Status Filter Chips */}
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ gap: 8 }}
                    >
                        {(['All', 'Pending', 'Approved', 'Rejected'] as StatusFilter[]).map(
                            (tab) => (
                                <Chip
                                    key={tab}
                                    variant="outline"
                                    selected={statusFilter === tab}
                                    onPress={() => setStatusFilter(tab)}
                                >
                                    {tab}
                                </Chip>
                            )
                        )}
                    </ScrollView>

                    {/* Empty State */}
                    {filteredApplications.length === 0 && (
                        <Card className="p-6 bg-card border-border items-center gap-2 mt-2">
                            <ClipboardList size={28} color="#9ca3af" />
                            <Text size="base" weight="semibold">
                                No Applications Found
                            </Text>
                            <Text size="xs" muted className="text-center">
                                You have no {statusFilter.toLowerCase()} leave requests right now.
                            </Text>
                        </Card>
                    )}

                    {/* Application Cards */}
                    {filteredApplications.map((app) => (
                        <Card key={app.leaveID} className="p-4 bg-card border-border gap-3">
                            <View className="flex-row items-center justify-between">
                                <View className="flex-row items-center gap-2">
                                    <Badge variant="outline" size="xs">
                                        {app.leaveType} Leave
                                    </Badge>
                                    <Text size="xs" muted>
                                        {app.days} {app.days === 1 ? 'day' : 'days'}
                                    </Text>
                                </View>
                                <Badge variant={getStatusBadgeVariant(app.status)} size="sm">
                                    {app.status}
                                </Badge>
                            </View>

                            <View className="gap-1">
                                <View className="flex-row items-center gap-2">
                                    <CalendarDays size={15} color="#5750F1" />
                                    <Text size="sm" weight="semibold">
                                        {app.startDate === app.endDate
                                            ? formatReadableDate(app.startDate)
                                            : `${formatReadableDate(app.startDate)} – ${formatReadableDate(
                                                  app.endDate
                                              )}`}
                                    </Text>
                                </View>
                                <Text size="sm" muted>
                                    {app.reason}
                                </Text>
                            </View>

                            <Separator />

                            <View className="flex-row items-center justify-between">
                                <View className="flex-row items-center gap-1.5">
                                    <Clock size={13} color="#9ca3af" />
                                    <Text size="xs" muted>
                                        Applied {formatReadableDate(app.createdAt)}
                                    </Text>
                                </View>

                                {app.status === 'Pending' ? (
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        className="h-8 px-2"
                                        onPress={() => handleCancelPending(app.leaveID)}
                                    >
                                        <View className="flex-row items-center gap-1">
                                            <Trash2 size={14} color="#ef4444" />
                                            <Text size="xs" className="text-destructive font-medium">
                                                Cancel
                                            </Text>
                                        </View>
                                    </Button>
                                ) : (
                                    <Text size="xs" muted>
                                        {app.reviewedBy ?? 'Reviewed'}
                                    </Text>
                                )}
                            </View>
                        </Card>
                    ))}
                </ScrollView>
            </SoftBackground>
        );
    }

    // -------------------------------------------------------------------------
    // VIEW 1: Leave Request Form Screen
    // -------------------------------------------------------------------------
    return (
        <SoftBackground className="flex-1" style={{ paddingTop: insets.top }}>
            <KeyboardAvoidingView
                className="flex-1"
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
                <ScrollView
                    className="flex-1"
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={{
                        paddingTop: 16,
                        paddingBottom: 110,
                        paddingHorizontal: 20,
                        gap: 12,
                    }}
                >
                    {/* Header + Applications Button */}
                    <View className="flex-row items-start justify-between gap-3">
                        <View className="flex-1 gap-0.5">
                            <Text
                                size="xs"
                                muted
                                className="uppercase tracking-wider font-semibold"
                            >
                                Time Off
                            </Text>
                            <Text weight="bold" className="text-2xl">
                                Leave Request
                            </Text>
                            <Text size="sm" muted>
                                Submit leave for contractor approval
                            </Text>
                        </View>

                        <Button
                            variant="outline"
                            size="sm"
                            className="rounded-full border-border px-3.5 mt-1"
                            onPress={() => setShowApplications(true)}
                        >
                            <View className="flex-row items-center gap-1.5">
                                <ClipboardList size={15} color="#5750F1" />
                                <Text size="xs" weight="semibold">
                                    Applications
                                </Text>
                                <Badge variant="secondary" size="xs">
                                    {applications.length}
                                </Badge>
                            </View>
                        </Button>
                    </View>

                    {/* Concise Leave Balance Summary */}
                    <View className="flex-row gap-1.5">
                        <Card className="flex-1 p-3.5 bg-yellow-200 border-border gap-1">
                            <Text size="xs" muted>
                                Annual
                            </Text>
                            <Text weight="bold" className="text-xl">
                                8
                                <Text size="xs" muted>
                                    {' '}
                                    / 12d
                                </Text>
                            </Text>
                        </Card>
                        <Card className="flex-1 p-3.5 bg-blue-200 border-border gap-1">
                            <Text size="xs" muted>
                                Medical
                            </Text>
                            <Text weight="bold" className="text-xl">
                                12
                                <Text size="xs" muted>
                                    {' '}
                                    / 14d
                                </Text>
                            </Text>
                        </Card>
                        <Card className="flex-1 p-3.5 bg-red-200 border-border gap-1">
                            <Text size="xs" muted>
                                Emergency
                            </Text>
                            <Text weight="bold" className="text-xl">
                                2
                                <Text size="xs" muted>
                                    {' '}
                                    / 3d
                                </Text>
                            </Text>
                        </Card>
                    </View>

                    {/* Leave Request Form Card */}
                    <Card className="p-5 bg-card border-border gap-5">
                        {/* 1. Leave Type */}
                        <View className="gap-2">
                            <Text size="sm" weight="semibold">
                                Leave Type
                            </Text>
                            <View className="flex-row gap-2">
                                {LEAVE_TYPES.map((type) => (
                                    <Chip
                                        key={type}
                                        variant="outline"
                                        selected={leaveType === type}
                                        onPress={() => setLeaveType(type)}
                                    >
                                        {type}
                                    </Chip>
                                ))}
                            </View>
                        </View>

                        <Separator />

                        {/* 2. Date Range */}
                        <View className="gap-3">
                            <View className="flex-row items-center justify-between">
                                <Text size="sm" weight="semibold">
                                    Leave Dates
                                </Text>
                                {requestedDays > 0 && (
                                    <Badge variant="secondary" size="xs">
                                        {requestedDays}{' '}
                                        {requestedDays === 1 ? 'day' : 'days'}
                                    </Badge>
                                )}
                            </View>

                            {/* Quick Date Presets */}
                            <View className="flex-row flex-wrap gap-2">
                                <Chip
                                    variant="outline"
                                    selected={
                                        startDate === addDays(today, 1) &&
                                        endDate === addDays(today, 1)
                                    }
                                    onPress={() => applyDatePreset(1, 1)}
                                >
                                    Tomorrow
                                </Chip>
                                <Chip
                                    variant="outline"
                                    selected={
                                        startDate === addDays(today, 1) &&
                                        endDate === addDays(today, 2)
                                    }
                                    onPress={() => applyDatePreset(1, 2)}
                                >
                                    Next 2 Days
                                </Chip>
                                <Chip
                                    variant="outline"
                                    selected={
                                        startDate === addDays(today, 7) &&
                                        endDate === addDays(today, 7)
                                    }
                                    onPress={() => applyDatePreset(7, 7)}
                                >
                                    Next Week
                                </Chip>
                            </View>

                            {/* Start & End Date Inputs */}
                            <View className="flex-row gap-3">
                                <View className="flex-1 gap-1.5">
                                    <Text size="xs" muted>
                                        Start Date
                                    </Text>
                                    <TextInput
                                        value={startDate}
                                        onChangeText={(text) => {
                                            setStartDate(text);
                                            setFormError(null);
                                        }}
                                        placeholder="YYYY-MM-DD"
                                        placeholderTextColor="#9ca3af"
                                        className="border border-border rounded-xl px-3.5 py-2.5 text-sm text-foreground bg-background"
                                    />
                                </View>

                                <View className="flex-1 gap-1.5">
                                    <Text size="xs" muted>
                                        End Date
                                    </Text>
                                    <TextInput
                                        value={endDate}
                                        onChangeText={(text) => {
                                            setEndDate(text);
                                            setFormError(null);
                                        }}
                                        placeholder="YYYY-MM-DD"
                                        placeholderTextColor="#9ca3af"
                                        className="border border-border rounded-xl px-3.5 py-2.5 text-sm text-foreground bg-background"
                                    />
                                </View>
                            </View>
                        </View>

                        <Separator />

                        {/* 3. Reason */}
                        <View className="gap-2.5">
                            <Text size="sm" weight="semibold">
                                Reason
                            </Text>
                            <TextInput
                                value={reason}
                                onChangeText={(text) => {
                                    setReason(text);
                                    setFormError(null);
                                }}
                                placeholder="Briefly explain your reason for leave..."
                                placeholderTextColor="#9ca3af"
                                multiline
                                numberOfLines={3}
                                textAlignVertical="top"
                                className="border border-border rounded-xl px-3.5 py-3 min-h-[88px] text-sm text-foreground bg-background"
                            />

                            {/* Quick-fill Reason Chips */}
                            <View className="flex-row flex-wrap gap-1.5">
                                {REASON_PRESETS[leaveType].map((preset) => (
                                    <Chip
                                        key={preset}
                                        variant="outline"
                                        selected={reason === preset}
                                        onPress={() => {
                                            setReason(preset);
                                            setFormError(null);
                                        }}
                                    >
                                        {preset}
                                    </Chip>
                                ))}
                            </View>
                        </View>

                        {/* Inline Validation Error */}
                        {formError && (
                            <View className="flex-row items-center gap-2 bg-destructive/10 p-3 rounded-xl">
                                <AlertCircle size={16} color="#ef4444" />
                                <Text size="xs" className="text-destructive flex-1">
                                    {formError}
                                </Text>
                            </View>
                        )}

                        {/* Submit Button */}
                        <Button
                            size="lg"
                            className="w-full rounded-full"
                            onPress={handleSubmit}
                        >
                            <View className="flex-row items-center justify-center gap-2">
                                <Send size={16} color="#ffffff" />
                                <Text size="base" className="text-white font-semibold">
                                    Submit Leave Request
                                </Text>
                            </View>
                        </Button>
                    </Card>

                    {/* Helper Note on ARGA Scheduling */}
                    <Text size="xs" muted className="text-center px-2">
                        Approved leave automatically excludes you from daily ARGA task scheduling on those dates.
                    </Text>
                </ScrollView>
            </KeyboardAvoidingView>

            {/* Submission Confirmation Dialog */}
            <Dialog open={successModalOpen} onOpenChange={setSuccessModalOpen}>
                <Dialog.Content className="gap-4">
                    <View className="items-center gap-2">
                        <View className="h-14 w-14 rounded-full bg-emerald-500/15 items-center justify-center">
                            <CheckCircle2 size={28} color="#16a34a" />
                        </View>
                        <Dialog.Title className="text-xl font-bold text-center">
                            Request Submitted
                        </Dialog.Title>
                        <Dialog.Description className="text-center text-sm">
                            Your leave application has been sent to your contractor for review.
                        </Dialog.Description>
                    </View>

                    {lastSubmitted && (
                        <Card className="p-3 bg-secondary/30 border-border gap-2">
                            <View className="flex-row justify-between items-center">
                                <Text size="xs" muted>
                                    Type
                                </Text>
                                <Badge variant="outline" size="xs">
                                    {lastSubmitted.leaveType} Leave
                                </Badge>
                            </View>
                            <View className="flex-row justify-between items-center">
                                <Text size="xs" muted>
                                    Dates
                                </Text>
                                <Text size="xs" weight="semibold">
                                    {lastSubmitted.startDate} to {lastSubmitted.endDate} (
                                    {lastSubmitted.days}d)
                                </Text>
                            </View>
                            <View className="flex-row justify-between items-center">
                                <Text size="xs" muted>
                                    Status
                                </Text>
                                <Badge variant="secondary" size="xs">
                                    Pending
                                </Badge>
                            </View>
                        </Card>
                    )}

                    <Dialog.Footer className="flex-col gap-2 w-full pt-1">
                        <Button
                            size="lg"
                            className="w-full"
                            onPress={() => {
                                setSuccessModalOpen(false);
                                setShowApplications(true);
                            }}
                        >
                            View My Applications
                        </Button>
                        <Button
                            variant="ghost"
                            size="sm"
                            className="w-full"
                            onPress={() => setSuccessModalOpen(false)}
                        >
                            Done
                        </Button>
                    </Dialog.Footer>
                </Dialog.Content>
            </Dialog>
        </SoftBackground>
    );
}
