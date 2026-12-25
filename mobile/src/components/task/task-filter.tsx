import React, { useMemo } from "react";
import { MapPin } from "lucide-react-native";
import { Button, Card, Chip, Text } from "panelui-native";
import { ScrollView, View } from "react-native";
import { SpaceGroup } from "@/src/lib/api/task/types";

export function TaskFilter({
    spaces,
    selectedBlock,
    selectedFloor,
    selectedSpace,
    onSelectBlock,
    onSelectFloor,
    onSelectSpace,
    onResetFilters,
    isLoading,
}: {
    spaces: SpaceGroup[];
    selectedBlock: string | null;
    selectedFloor: string | null;
    selectedSpace: string | null;
    onSelectBlock: (block: string | null) => void;
    onSelectFloor: (floor: string | null) => void;
    onSelectSpace: (space: string | null) => void;
    onResetFilters: () => void;
    isLoading: boolean;
}) {
    const blocks = useMemo(() => {
        return Array.from(new Set(spaces.map((s) => s.BlockName).filter(Boolean)));
    }, [spaces]);

    const floors = useMemo(() => {
        if (!selectedBlock) return [];
        return Array.from(
            new Set(
                spaces
                    .filter((s) => s.BlockName === selectedBlock)
                    .map((s) => s.FloorName)
                    .filter(Boolean)
            )
        );
    }, [spaces, selectedBlock]);

    const floorSpaces = useMemo(() => {
        if (!selectedBlock || !selectedFloor) return [];
        return spaces.filter(
            (s) => s.BlockName === selectedBlock && s.FloorName === selectedFloor
        );
    }, [spaces, selectedBlock, selectedFloor]);

    const hasActiveFilter = Boolean(selectedBlock || selectedFloor || selectedSpace);

    const activeBreadcrumb = [selectedBlock, selectedFloor, selectedSpace]
        .filter(Boolean)
        .join(" › ");

    if (isLoading || spaces.length === 0) {
        return null;
    }

    return (
        <View className="gap-3">
            <View className="gap-2">
                <View className="flex-row items-center justify-between">
                    <View className="flex-row items-center gap-2">
                        <Text size="sm" weight="semibold" muted className="uppercase tracking-wider">
                            Block
                        </Text>
                        <View className="min-w-6 h-6 items-center justify-center rounded-full border border-border px-1.5">
                            <Text size="xs" weight="semibold">{blocks.length}</Text>
                        </View>
                    </View>
                    {hasActiveFilter && (
                        <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2"
                            onPress={onResetFilters}
                        >
                            <Text size="xs" className="text-primary font-medium">Show All</Text>
                        </Button>
                    )}
                </View>

                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 8 }}
                >
                    <Chip
                        variant="outline"
                        className="px-5"
                        selected={selectedBlock === null}
                        onPress={() => onSelectBlock(null)}
                    >
                        All
                    </Chip>
                    {blocks.map((blockName) => (
                        <Chip
                            key={blockName}
                            variant="outline"
                            selected={selectedBlock === blockName}
                            onPress={() => onSelectBlock(blockName)}
                        >
                            {blockName}
                        </Chip>
                    ))}
                </ScrollView>
            </View>

            {selectedBlock && floors.length > 0 && (
                <View className="gap-2">
                    <View className="flex-row items-center gap-2">
                        <Text size="xs" weight="semibold" muted className="uppercase tracking-wider">
                            Floor
                        </Text>
                        <View className="min-w-5 h-5 items-center justify-center rounded-full border border-border px-1.5">
                            <Text size="xs" weight="semibold">{floors.length}</Text>
                        </View>
                    </View>

                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ gap: 8 }}
                    >
                        <Chip
                            variant="outline"
                            className="px-4"
                            selected={selectedFloor === null}
                            onPress={() => onSelectFloor(null)}
                        >
                            All Floors
                        </Chip>
                        {floors.map((floorName) => (
                            <Chip
                                key={floorName}
                                variant="outline"
                                selected={selectedFloor === floorName}
                                onPress={() => onSelectFloor(floorName)}
                            >
                                {floorName}
                            </Chip>
                        ))}
                    </ScrollView>
                </View>
            )}

            {selectedBlock && selectedFloor && floorSpaces.length > 0 && (
                <View className="gap-2">
                    <View className="flex-row items-center gap-2">
                        <Text size="xs" weight="semibold" muted className="uppercase tracking-wider">
                            Space
                        </Text>
                        <View className="min-w-5 h-5 items-center justify-center rounded-full border border-border px-1.5">
                            <Text size="xs" weight="semibold">{floorSpaces.length}</Text>
                        </View>
                    </View>

                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ gap: 8 }}
                    >
                        <Chip
                            variant="outline"
                            className="px-4"
                            selected={selectedSpace === null}
                            onPress={() => onSelectSpace(null)}
                        >
                            All Spaces
                        </Chip>
                        {floorSpaces.map((s) => (
                            <Chip
                                key={s.SpaceCode}
                                variant="outline"
                                selected={selectedSpace?.toLowerCase() === s.SpaceCode.toLowerCase()}
                                onPress={() => onSelectSpace(s.SpaceCode)}
                            >
                                {s.SpaceName}
                            </Chip>
                        ))}
                    </ScrollView>
                </View>
            )}

            {/* Active Filter Summary / QR Scan Alert */}
            {hasActiveFilter && (
                <Card className="p-3 py-2 bg-primary/5 border-primary/20 flex-row items-center justify-between">
                    <View className="flex-row items-center gap-2 flex-1 pr-2">
                        <MapPin size={16} color="currentColor" />
                        <Text size="xs" weight="medium" numberOfLines={1} className="flex-1">
                            {activeBreadcrumb}
                        </Text>
                    </View>
                    <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2"
                        onPress={onResetFilters}
                    >
                        Reset
                    </Button>
                </Card>
            )}
        </View>
    );
}