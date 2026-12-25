export type AssignmentStatus = 'Pending' | 'In Progress' | 'Completed' | 'Cancelled';

export function normalizeStatus(raw?: string | null): AssignmentStatus {
    const val = (raw || 'Pending').trim().toLowerCase();
    if (val === 'in progress' || val === 'inprogress' || val === 'in_progress') {
        return 'In Progress';
    }
    if (val === 'completed') {
        return 'Completed';
    }
    if (val === 'cancelled' || val === 'canceled' || val === 'skipped') {
        return 'Cancelled';
    }
    return 'Pending';
}