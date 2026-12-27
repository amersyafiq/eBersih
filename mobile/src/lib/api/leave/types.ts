export type LeaveType = 'Annual' | 'Medical' | 'Emergency';
export type LeaveStatus = 'Pending' | 'Approved' | 'Rejected';

export interface LeaveCreatePayload {
    LeaveType: LeaveType;
    StartDate: string; // YYYY-MM-DD
    EndDate: string;
    Reason: string;
}

export interface LeaveResponse extends LeaveCreatePayload {
    LeaveID: number;
    Status: LeaveStatus;
    CreatedAt: string;
    ReviewedBy: string | null;
}
