import { WorkloadIcon, GaIcon, ContractorReportIcon, RatingIcon, AttendanceIcon, CleanerIcon } from "./report-icons";
import { canAccess } from "@/src/lib/access";
import {
  BuildingIcon,
  CalendarIcon,
  ContractorIcon,
  HomeIcon,
  InvoiceIcon,
  TableIcon,
  TaskIcon,
  UserGroupIcon
} from "./icon";

interface NavSection {
  label: string;
  items: { title: string; url: string; icon: React.ReactNode; items: { title: string; url: string }[] }[];
}

export const NAV_DATA: NavSection[] = [
  {
    label: "MAIN MENU",
    items: [
      {
        title: "Overview",
        url: "/overview",
        icon: <HomeIcon />,
        items: [],
      },   
      {
        title: "Live Monitor",
        url: "/live",
        icon: <TableIcon />,
        items: [],
      },
      {
        title: "Calendar",
        url: "/calendar",
        icon: <CalendarIcon />,
        items: [],
      },
      {
        title: "Manage Cleaner",
        url: "/cleaner",
        icon: <UserGroupIcon />,
        items: [],
      },
      {
        title: "Manage Facility",
        url: "/facility",
        icon: <BuildingIcon />,
        items: [],
      },
      {
        title: "Manage Contractor",
        url: "/contractor",
        icon: <ContractorIcon />,
        items: [],
      },
      {
        title: "Manage Task",
        url: "/task",
        icon: <TaskIcon />,
        items: [],
      },
    ],
  },
  {
    label: "REPORT",
    items: [
      { title: "Workload Distribution", url: "/report/workload", icon: <WorkloadIcon />, items: [] },
      { title: "GA Performance", url: "/report/ga-performance", icon: <GaIcon />, items: [] },
      { title: "Contractor Performance", url: "/report/contractor-performance", icon: <ContractorReportIcon />, items: [] },
      { title: "Facility Rating", url: "/report/facility-rating", icon: <RatingIcon />, items: [] },
      { title: "Attendance List", url: "/report/attendance", icon: <AttendanceIcon />, items: [] },
      { title: "Cleaner Performance", url: "/report/cleaner-performance", icon: <CleanerIcon />, items: [] },
    ],
  },
  {
    label: "GENETIC ALGORITHM",
    items: [
      {
        title: "ARGA Simulator",
        url: "/ga/simulator",
        icon: <HomeIcon />,
        items: [],
      },
      {
        title: "eAduan Test Bench",
        url: "/ga/eaduan",
        icon: <HomeIcon />,
        items: [],
      },
    ],
  },
];

export function getNavForRole(role?: string) {
  return NAV_DATA.map((section) => ({
    ...section,
    items: section.items
      .map((item) => ({
        ...item,
        items: item.items.filter((child) => canAccess(role, child.url)),
      }))
      .filter((item) => ("url" in item && item.url ? canAccess(role, item.url) : item.items.length > 0)),
  })).filter((section) => section.items.length > 0);
}
