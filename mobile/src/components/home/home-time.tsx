import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Text } from 'panelui-native';
import { Badge } from 'panelui-native/components/badge';
import { PingDot } from '@/src/components/ui/ping-dot';
import { formatLocalDateString, isShiftActive } from '@/src/lib/utils/shift';

const MONTHS = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

function formatOrdinalDate(date: Date): string {
    const day = date.getDate();
    const month = MONTHS[date.getMonth()];
    const year = date.getFullYear();

    const remainder100 = day % 100;
    let suffix = 'th';
    if (remainder100 < 11 || remainder100 > 13) {
        if (day % 10 === 1) suffix = 'st';
        else if (day % 10 === 2) suffix = 'nd';
        else if (day % 10 === 3) suffix = 'rd';
    }

    return `${day}${suffix} ${month} ${year}`;
}

function getActiveShiftLabel(shift: string | null | undefined, date: Date): string {
    const normalized = (shift || '1').trim().toLowerCase();

    if (normalized === '2a') return 'Shift 2a';
    if (normalized === '3' || (normalized === '1' && date.getDay() === 6)) return 'Shift 3';
    return 'Shift 1';
}

interface ShiftStatusPillProps {
    shift?: string | null;
}

export function ShiftStatusPill({ shift }: ShiftStatusPillProps) {
    const [now, setNow] = useState(() => new Date());

    // Refresh every 60s so shift status & active dot update automatically
    useEffect(() => {
        const interval = setInterval(() => {
            setNow(new Date());
        }, 60_000);

        return () => clearInterval(interval);
    }, []);

    const todayStr = formatLocalDateString(now);
    const isActive = isShiftActive(shift, todayStr, now);
    const label = getActiveShiftLabel(shift, now)

    return (
        <View className="border border-border bg-background rounded-full px-4.5 py-2 flex flex-row items-center gap-2">
            {isActive ? (
                <PingDot />
            ) : (
                <View className="h-2.5 w-2.5 rounded-full bg-muted-foreground/40" />
            )}

            <View>
                <Text size="sm" weight="medium">
                    {formatOrdinalDate(now)}
                </Text>
                <Badge size="xs" variant="secondary">
                    {label}
                </Badge>
            </View>
        </View>
    );
}