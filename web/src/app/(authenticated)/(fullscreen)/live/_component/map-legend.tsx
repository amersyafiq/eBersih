"use client";

import { Card, CardHeader } from "@/src/components/tailgrids/core/card";
import { Spinner } from "@/src/components/tailgrids/core/spinner";
import { ZoneProps } from "@/src/services/api/live/types";
import { getZoneColor, type ZoneColor } from "@/src/utils/zoneColors";

export default function MapLegend({
    zones,
    isLoading,
    zoneColorMap,
}: {
    zones?: ZoneProps[];
    isLoading: boolean;
    zoneColorMap: Map<string, ZoneColor>;
}) {
    const uniqueSections = Array.from(
        new Map(
            zones?.map(zone => [
                zone.SectionCode,
                { SectionCode: zone.SectionCode, sectionName: zone.SectionName }
            ])
        ).values()
    );
    return (
        <Card className="absolute bottom-5 left-5 z-20 flex flex-col bg-background-white-primary/65 backdrop-blur-lg">
            {isLoading ? (
                <Spinner className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" />
            ) : (
                <>
                    <CardHeader className="mb-1">
                        <h3 className="text-sm font-medium leading-tight text-text-primary">MAP LEGEND &amp; OPERATION SECTIONS</h3>
                        <p className="text-xs font-light text-text-tertiary">v1.0</p>
                    </CardHeader>
                    <div className="grid grid-cols-2 gap-1 py-1">
                        {uniqueSections?.map((section) => {
                            const { fill, stroke } = getZoneColor(section.SectionCode, zoneColorMap);
                            return (
                                <div
                                    key={section.SectionCode}
                                    className="flex items-center gap-2 rounded-lg border border-base-200 bg-background-white-primary p-1 px-2"
                                >
                                    <div className="flex h-full items-center">
                                        <div
                                            className="h-3 w-3 rounded-full border"
                                            style={{ backgroundColor: fill, borderColor: stroke }}
                                        />
                                    </div>
                                    <div className="flex flex-col">
                                        <h3 className="text-xs font-medium">Zone {section.SectionCode}</h3>
                                        <p className="text-xs text-text-100">{section.sectionName}</p>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </>
            )}
        </Card>
    );
}
