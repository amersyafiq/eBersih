export interface CleanerProps {
    UserID: number;
    Fullname: string;
    Email: string;
    PhoneNo: string;
    Category: string | null;
    Shift: string | null;
    IsActive: boolean;
    zone: { ZoneCode: string } | null;
}