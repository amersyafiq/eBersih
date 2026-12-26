import { CleanerNode, FacilityNode } from "@/src/app/(authenticated)/(fullscreen)/live/types";

export interface ZoneProps {
    ZoneCode: string,
    ZoneName: string,
    CampusCode: string,
    ZoneID: number,
    IsActive: boolean,
    SectionCode: string,
    SectionName: string,
}

export interface StatusProps {
    CampusCode: string;
    ZoneCode: string | null;
    ZoneName: string | null;
    SectionCode: string | null;
    SectionName: string | null;
    BuildingCode: string;
    BuildingName: string;
    TotalAssignments: number;
    TotalCompletedAssignments: number;
    TotalCleaners: number;
}


export interface BuildingDetailsProps {
    buildingCode: string;
    buildingName: string;
    scheduleDate: string;
    facilityData: FacilityNode[];
    cleanerData: CleanerNode[];
}