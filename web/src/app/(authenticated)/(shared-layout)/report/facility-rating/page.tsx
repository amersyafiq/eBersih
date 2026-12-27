import DssReport from "../_component/dss-report";

export default function Page() {
    return <DssReport title="Facility Rating" slug="facility-rating" note="Average supervisor rating per space, worst first."
        columns={[["name", "Space"], ["block", "Block"], ["rated", "Times rated"], ["rating", "Rating (0-2)"], ["dirty", "Kotor count"], ["action", "Recommendation"]]} />;
}
