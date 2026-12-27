import DssReport from "../_component/dss-report";

export default function Page() {
    return <DssReport title="Contractor Performance" slug="contractor-performance" note="Score: completion 50%, cleanliness 30%, attendance 20%. Good is 80 or above, Monitor is 60 to 79."
        columns={[["name", "Contractor"], ["tasks", "Tasks"], ["completion", "Completion %"], ["rating", "Rating (0-2)"], ["attendance", "Attendance %"], ["score", "Score"], ["action", "Recommendation"]]} />;
}
