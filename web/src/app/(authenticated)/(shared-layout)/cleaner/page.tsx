import CleanerManager from "@/src/components/common/cleaner-manager";
import PageHeader from "@/src/components/common/page-header";

export default function CleanerPage() {
    return (
        <div className="mt-6 space-y-5">
            <PageHeader title="Manage Cleaner" href="/cleaner" />
            <div className="px-2 lg:px-5"><CleanerManager /></div>
        </div>
    );
}
