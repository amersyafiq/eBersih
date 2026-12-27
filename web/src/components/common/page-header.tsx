import { Breadcrumbs } from "@/src/components/tailgrids/core/breadcrumbs";

export default function PageHeader({ title, href }: { title: string; href: string }) {
    return (
        <div className="flex flex-col-reverse items-start justify-between gap-3 px-2 sm:flex-row sm:items-center lg:px-6">
            <h1 className="mb-1 text-[28px] leading-8 font-medium text-text-primary">{title}</h1>
            <Breadcrumbs dividerType="chevron" items={[{ href: "/", label: "Home" }, { href, label: title }]} />
        </div>
    );
}
