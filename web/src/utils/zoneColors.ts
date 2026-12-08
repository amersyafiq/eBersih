import colors from "tailwindcss/colors";

export type ZoneColor = { fill: string; stroke: string; background: string };

const ZONE_PALETTE: ZoneColor[] = [
  { fill: colors.lime[200],    stroke: colors.lime[500],    background: colors.lime[50] },
  { fill: colors.amber[200],   stroke: colors.amber[500],   background: colors.amber[50] },
  { fill: colors.indigo[200],  stroke: colors.indigo[500],  background: colors.indigo[50] },
  { fill: colors.emerald[200], stroke: colors.emerald[500], background: colors.emerald[50] },
  { fill: colors.rose[200],    stroke: colors.rose[500],    background: colors.rose[50] },
  { fill: colors.sky[200],     stroke: colors.sky[500],     background: colors.sky[50] },
];

export const NO_ZONE_COLOR: ZoneColor = {
  fill: colors.white,
  stroke: colors.white,
  background: colors.white,
};

export function buildZoneColorMap(zones: { sectionCode: string }[]): Map<string, ZoneColor> {
  const map = new Map<string, ZoneColor>();

  [...zones]
    .sort((a, b) => a.sectionCode.localeCompare(b.sectionCode)) // stable order, independent of API ordering
    .forEach((zone, index) => {
      map.set(zone.sectionCode, ZONE_PALETTE[index % ZONE_PALETTE.length]); // wraps if >6 ever happens
    });

  return map;
}

export function getZoneColor(
  sectionCode: string | null,
  colorMap: Map<string, ZoneColor>
): ZoneColor {
  if (!sectionCode) return NO_ZONE_COLOR;
  return colorMap.get(sectionCode) ?? NO_ZONE_COLOR;
}