export function formatLocalDateString(date: Date = new Date()): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function getShiftBounds(
    userShift: string | null | undefined,
    scheduleDate: string
): { start: Date; end: Date } | null {
    const baseDate = new Date(`${scheduleDate}T00:00:00`);
    if (isNaN(baseDate.getTime())) return null;

    const normalized = (userShift || '1').trim().toLowerCase();
    const isSaturday = baseDate.getDay() === 6;

    let startHour = 7;
    let startMinute = 30;
    let endHour = 16;
    let endMinute = 30;

    if (normalized === '2a') {
        startHour = 16;
        startMinute = 30;
        endHour = 21;
        endMinute = 30;
    } else if (normalized === '3' || (normalized === '1' && isSaturday)) {
        startHour = 8;
        startMinute = 0;
        endHour = 13;
        endMinute = 0;
    }

    const start = new Date(baseDate);
    start.setHours(startHour, startMinute, 0, 0);

    const end = new Date(baseDate);
    end.setHours(endHour, endMinute, 0, 0);

    return { start, end };
}

/**
 * Returns true if the current time is within the cleaner's shift window
 * (at or after start time, and before end time) for the given schedule date.
 */
export function isShiftActive(
    userShift: string | null | undefined,
    scheduleDate: string,
    now: Date = new Date()
): boolean {
    const bounds = getShiftBounds(userShift, scheduleDate);
    if (!bounds) return false;
    return now >= bounds.start && now < bounds.end;
}