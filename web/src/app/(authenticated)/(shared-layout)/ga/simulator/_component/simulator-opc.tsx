import { Button } from "@/src/components/tailgrids/core/button";
import { Card } from "@/src/components/tailgrids/core/card";
import { GARunResponse } from "@/src/services/api/simulator/types";
import { useMemo } from "react";
import { CartesianGrid, ComposedChart, Legend, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export default function OptimizationPerformanceChart({
    result,
    showAvgFitness,
    onToggleAvg,
}: {
    result: GARunResponse;
    showAvgFitness: boolean;
    onToggleAvg: () => void;
}) {
    const restartGenerations = useMemo(
        () =>
            result.FitnessHistory.filter((pt) => pt.is_restart).map((pt) => pt.generation),
        [result.FitnessHistory]
    );

    return (
        <Card>
            <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                    <h3 className="text-base font-semibold text-text-primary">
                        Optimization Performance (Fitness Convergence)
                    </h3>
                    <p className="text-xs text-text-tertiary">
                        Lower fitness is better. Orange dashed lines mark Adaptive Restart perturbations;
                        green dashed line marks Best Generation ({result.BestGeneration}).
                    </p>
                </div>
                <Button
                    type="button"
                    onClick={onToggleAvg}
                    appearance="outline"
                    size="xs"
                >
                    {showAvgFitness ? "Hide Avg Fitness" : "Show Avg Fitness"}
                </Button>
            </div>

            <div className="h-85 w-full">
                <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                        data={result.FitnessHistory}
                        margin={{ top: 18, right: 20, left: 0, bottom: 10 }}
                    >
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                        <XAxis
                            dataKey="generation"
                            tick={{ fontSize: 12, fill: "#6B7280" }}
                            label={{
                                value: "Generation",
                                position: "insideBottom",
                                offset: -5,
                                fontSize: 12,
                                fill: "#6B7280",
                            }}
                        />
                        <YAxis
                            yAxisId="left"
                            tick={{ fontSize: 12, fill: "#6B7280" }}
                            domain={["auto", "auto"]}
                            label={{
                                value: "Best Fitness",
                                angle: -90,
                                position: "insideLeft",
                                fontSize: 12,
                                fill: "#9CA3AF",
                            }}
                        />
                        {showAvgFitness && (
                            <YAxis
                                yAxisId="right"
                                orientation="right"
                                tick={{ fontSize: 11, fill: "#9CA3AF" }}
                                label={{
                                    value: "Avg Fitness",
                                    angle: 90,
                                    position: "insideRight",
                                    fontSize: 11,
                                    fill: "#9CA3AF",
                                }}
                            />
                        )}

                        <Tooltip
                            formatter={(value: number, name: string) => [value.toFixed(4), name]}
                            labelFormatter={(gen) => {
                                const isRestart = restartGenerations.includes(Number(gen));
                                return `Generation ${gen}${isRestart ? " (RESTART TRIGGERED)" : ""}`;
                            }}
                            contentStyle={{
                                borderRadius: "8px",
                                borderColor: "#E5E7EB",
                                fontSize: "12px",
                            }}
                        />
                        <Legend position="insideTopRight" height={30} />

                        {/* Vertical Restart Lines */}
                        {result.Settings.UseRestart &&
                            restartGenerations.map((gen, idx) => (
                                <ReferenceLine
                                    key={`restart-${gen}`}
                                    x={gen}
                                    yAxisId="left"
                                    stroke="red"
                                    strokeDasharray="4 4"
                                    strokeWidth={1}
                                    label={
                                        idx === 0
                                            ? {
                                                value: "Restart",
                                                position: "top",
                                                fill: "red",
                                                fontSize: 11,
                                            }
                                            : undefined
                                    }
                                />
                            ))}

                        {/* Best Generation Marker */}
                        <ReferenceLine
                            x={result.BestGeneration}
                            yAxisId="left"
                            stroke="black"
                            strokeWidth={1}
                            label={{
                                value: `Best (Gen ${result.BestGeneration})`,
                                position: "top",
                                fill: "black",
                                fontSize: 11,
                                fontWeight: 600,
                            }}
                        />

                        <Line
                            yAxisId="left"
                            type="monotone"
                            dataKey="best_fitness"
                            name="Best Fitness"
                            stroke="#5750F1"
                            strokeWidth={2.2}
                            dot={false}
                            activeDot={{ r: 4 }}
                        />

                        {showAvgFitness && (
                            <Line
                                yAxisId="right"
                                type="monotone"
                                dataKey="avg_fitness"
                                name="Avg Population Fitness"
                                stroke="#b6b3f7"
                                strokeWidth={1.5}
                                dot={false}
                            />
                        )}
                    </ComposedChart>
                </ResponsiveContainer>
            </div>
        </Card>
    );
}