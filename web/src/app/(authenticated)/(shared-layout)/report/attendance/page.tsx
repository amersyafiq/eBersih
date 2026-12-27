import DssReport from "../_component/dss-report";

export default function Page() {
    return <DssReport title="Attendance List" slug="attendance" note="Covers days on which the cleaner had scheduled tasks."
        columns={[["date", "Date"], ["name", "Cleaner"], ["shift", "Shift"], ["clockIn", "Clock in"], ["clockOut", "Clock out"], ["action", "Status"]]} />;
}
