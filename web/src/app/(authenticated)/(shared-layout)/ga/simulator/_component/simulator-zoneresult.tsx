"use client";

import { useState } from "react";
import { GARunResponse } from "@/src/services/api/simulator/types";
import CleanerAssignmentsTable from "./simulator-cleanertable";
import OptimizationPerformanceChart from "./simulator-opc";
import StatCard from "./simulator-statcard";
import ShiftUtilizationChart from "./simulator-suc";
import WorkloadDistributionChart from "./simulator-wdc";

export default function ZoneResult({ result }: { result: GARunResponse }) {
    const [showAvgFitness, setShowAvgFitness] = useState(false);
    const [poolSelection, setPoolSelection] = useState<{ result: GARunResponse; pool: string } | null>(null);
    const [expandedCleanerId, setExpandedCleanerId] = useState<number | null>(null);

    const pools = Object.keys(result.Capacity.Breakdown);
    const defaultPool = pools.find((pool) => pool.includes("Shift 1 - Pekerja Am")) ?? pools[0] ?? "ALL";
    const selectedPool = poolSelection?.result === result ? poolSelection.pool : defaultPool;

    return (
        <div className="space-y-6">
            {/* 1. Top 4 Summary KPI Cards (TailGrids style matching Overview) */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                    title="Best Fitness Score"
                    value={result.Fitness.toFixed(4)}
                    subtext={`Balance: ${result.FitnessBreakdown.balance_penalty.toFixed(2)} | Travel: ${result.FitnessBreakdown.travel_penalty.toFixed(2)}`}
                    badge={
                        result.Violations === 0
                            ? { label: "0 Violations", tone: "success" }
                            : { label: `${result.Violations} Violations`, tone: "error" }
                    }
                />
                <StatCard
                    title="Convergence & Restarts"
                    value={`Gen ${result.BestGeneration}`}
                    subtext={`Total: ${result.TotalGenerations} / ${result.Settings.MaxGenerations} gens`}
                    badge={{
                        label: result.Settings.UseRestart
                            ? `${result.RestartCount} Restarts`
                            : "No Restart",
                        tone: result.Settings.UseRestart ? "warning" : "primary",
                    }}
                />
                <StatCard
                    title="Overall Utilization"
                    value={`${(result.Capacity.Overall.UtilizationRatio * 100).toFixed(1)}%`}
                    subtext={`${result.Capacity.Overall.TotalTaskDuration} / ${result.Capacity.Overall.TotalCapacity} mins (${result.Capacity.Overall.TotalCleaners} cleaners)`}
                    badge={{
                        label:
                            result.Capacity.Overall.UtilizationRatio <= 1 ? "Feasible" : "Overloaded",
                        tone: result.Capacity.Overall.UtilizationRatio <= 1 ? "success" : "error",
                    }}
                />
                <StatCard
                    title="Execution Time"
                    value={`${result.ExecutionSeconds.toFixed(2)}s`}
                    subtext={`Pop: ${result.Settings.PopulationSize} | Seed: ${result.Settings.Seed ?? "Random"}`}
                    badge={{
                        label: result.Settings.UseRestart
                            ? `ARGA`
                            : "Standard GA",
                        tone: "primary",
                    }}
                />
            </div>

            {/* 2. Chart 1: Optimization Performance (Fitness vs Generation + Restart Lines) */}
            <OptimizationPerformanceChart
                result={result}
                showAvgFitness={showAvgFitness}
                onToggleAvg={() => setShowAvgFitness((v) => !v)}
            />

            {/* 3. Charts 2 & 3 Side-by-Side on Large Screens */}
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                <div className="xl:col-span-7">
                    <WorkloadDistributionChart
                        result={result}
                        selectedPool={selectedPool}
                        onSelectPool={(pool) => setPoolSelection({ result, pool })}
                    />
                </div>
                <div className="xl:col-span-5">
                    <ShiftUtilizationChart result={result} />
                </div>
            </div>

            {/* 4. Cleaner Schedule Breakdown Table */}
            <CleanerAssignmentsTable
                result={result}
                expandedCleanerId={expandedCleanerId}
                onToggleExpand={(id) =>
                    setExpandedCleanerId((prev) => (prev === id ? null : id))
                }
            />
        </div>
    );
}
