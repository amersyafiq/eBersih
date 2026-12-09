import { Badge } from "@/src/components/tailgrids/core/badge";
import { Card } from "@/src/components/tailgrids/core/card";

export default function StatCard({
    title,
    value,
    subtext,
    badge,
}: {
    title: string;
    value: string;
    subtext: string;
    badge?: { label: string; tone: "success" | "error" | "warning" | "primary" };
}) {
    return (
        <Card>
            <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-text-primary">{title}</p>
                {badge && (
                    <Badge
                        color={badge.tone}
                        size="sm"
                    >
                        {badge.label}
                    </Badge>
                )}
            </div>
            <p className="mt-2 text-2xl font-semibold text-text-secondary ">{value}</p>
            <p className="mt-1 text-xs text-text-tertiary">{subtext}</p>
        </Card>
    );
}