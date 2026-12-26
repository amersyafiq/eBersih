"use client";

import L, { CRS, point, type Layer, type LeafletMouseEvent, type PathOptions } from "leaflet";
import { useMemo, useRef, type Dispatch, type RefObject, type SetStateAction } from "react";
import { GeoJSON } from "react-leaflet";
import { getZoneColor, NO_ZONE_COLOR, type ZoneColor } from "@/src/utils/zoneColors";
import type { BuildingFeature, SelectedBuilding } from "../types";
import type { TooltipState } from "./building-tooltip";
import { StatusProps } from "@/src/services/api/live/types";

const highlightStyle: PathOptions = {
    weight: 3,
    className: "shadow-xl",
};

const nonHighlightStyle: PathOptions = {
    weight: 0.8,
    className: "",
};

function normalizeCode(code?: string | null) {
    return code?.trim().toUpperCase() ?? "";
}

function getBuildingStyle(
    feature: BuildingFeature | undefined,
    statusByCode: Map<string, StatusProps>,
    zoneColorMap: Map<string, ZoneColor>,
): PathOptions {
    const code = normalizeCode(feature?.properties?.building);
    const status = code ? statusByCode.get(code) : undefined;

    if (!status || status.TotalAssignments <= 0) {
        return {
            fillColor: NO_ZONE_COLOR.fill,
            fillOpacity: 1,
            color: NO_ZONE_COLOR.stroke,
            weight: 0.8,
        };
    }

    const { fill, stroke } = getZoneColor(status.SectionCode, zoneColorMap);
    return {
        fillColor: fill,
        fillOpacity: 1,
        color: stroke,
        weight: 0.8,
    };
}

export default function BuildingsLayer({
    geoData,
    zoneColorMap,
    setTooltip,
    containerRef,
    buildingStatus,
    setSelectedBuilding,
}: {
    geoData: GeoJSON.FeatureCollection;
    zoneColorMap: Map<string, ZoneColor>;
    setTooltip: Dispatch<SetStateAction<TooltipState>>;
    containerRef: RefObject<HTMLDivElement | null>;
    buildingStatus?: StatusProps[];
    setSelectedBuilding: Dispatch<SetStateAction<SelectedBuilding | null>>;
}) {
    const activeLayerRef = useRef<Layer | null>(null);

    const statusByCode = useMemo(() => {
        const map = new Map<string, StatusProps>();
        for (const item of buildingStatus ?? []) {
            map.set(normalizeCode(item.BuildingCode), item);
        }
        return map;
    }, [buildingStatus]);

    // Show only buildings with assignments on the selected date (for both roles)
    const visibleGeoData = useMemo<GeoJSON.FeatureCollection>(() => {
        return {
            ...geoData,
            features: geoData.features.filter((feature) => {
                const code = normalizeCode((feature as unknown as BuildingFeature).properties?.building);
                const status = code ? statusByCode.get(code) : undefined;
                return !!status && status.TotalAssignments > 0;
            }),
        };
    }, [geoData, statusByCode]);

    // Force react-leaflet <GeoJSON> to re-style and re-bind events when data changes
    const geoKey = useMemo(() => {
        return [...statusByCode.values()]
            .map((b) => `${b.BuildingCode}:${b.SectionCode ?? ""}:${b.TotalAssignments}:${b.TotalCompletedAssignments}`)
            .sort()
            .join("|");
    }, [statusByCode]);

    const style = useMemo(
        () => (feature: GeoJSON.Feature | undefined) =>
            getBuildingStyle(feature as BuildingFeature | undefined, statusByCode, zoneColorMap),
        [statusByCode, zoneColorMap],
    );

    function onEachFeature(feature: BuildingFeature, layer: Layer) {
        const name = feature.properties?.name ?? "Unknown";
        const code = feature.properties?.building;
        const normalized = normalizeCode(code);
        const path = layer as L.Path;

        layer.on({
            mouseover(e: LeafletMouseEvent) {
                path.setStyle(highlightStyle);
                const rect = containerRef.current?.getBoundingClientRect();
                const x = e.originalEvent.clientX - (rect?.left ?? 0);
                const y = e.originalEvent.clientY - (rect?.top ?? 0);
                const status = normalized ? statusByCode.get(normalized) : undefined;
                setTooltip({ visible: true, x, y, name, status });
            },
            mousemove(e: LeafletMouseEvent) {
                const rect = containerRef.current?.getBoundingClientRect();
                const x = e.originalEvent.clientX - (rect?.left ?? 0);
                const y = e.originalEvent.clientY - (rect?.top ?? 0);
                setTooltip((prev) => ({ ...prev, x, y }));
            },
            mouseout() {
                if (activeLayerRef.current !== layer) {
                    path.setStyle(nonHighlightStyle);
                }
                setTooltip((prev) => ({ ...prev, visible: false }));
            },
            click() {
                if (activeLayerRef.current && activeLayerRef.current !== layer) {
                    (activeLayerRef.current as L.Path).setStyle(nonHighlightStyle);
                }
                activeLayerRef.current = layer;
                path.setStyle(highlightStyle);
                setSelectedBuilding({ code, name });
            },
        });
    }

    return (
        <GeoJSON
            key={geoKey}
            data={visibleGeoData}
            style={style}
            onEachFeature={onEachFeature}
            coordsToLatLng={(coords) => CRS.EPSG3857.unproject(point(coords[0], coords[1]))}
        />
    );
}
