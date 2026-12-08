import { ChartContainer } from "@/src/components/tailgrids/core/chart";
import { CompletionSummary, DailyTrendItem } from "@/src/services/api/overview/types";
import { Area, AreaChart, CartesianGrid, Tooltip, XAxis, YAxis } from "recharts";

export default function OverviewChart({ dailyTrend, completionSummary }: { dailyTrend: DailyTrendItem[], completionSummary: CompletionSummary }) {
    return (
        <section className="grid grid-cols-1 gap-1 rounded-[14px] bg-background-gray-secondary_alt_2 p-1 xl:grid-cols-[1.4fr_1fr]">
            <div className="rounded-xl border-[0.5px] border-card-border bg-card-background p-5 h-full">
                <ChartContainer className="h-full w-full" height="100%" width="100%">
                    <AreaChart
                        data={dailyTrend ?? []}
                        margin={{ top: 5, right: 10, left: -20, bottom: 0 }}
                    >
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                        <defs>
                            <linearGradient id="background" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#3758F9" stopOpacity={0.2} />
                                <stop offset="95%" stopColor="#3758F9" stopOpacity={0} />
                            </linearGradient>
                        </defs>

                        <XAxis
                            dataKey="date"
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: "var(--color-text-tertiary)", fontSize: 12 }}
                            dy={10}
                            tickFormatter={(value: string) =>
                                new Date(value).toLocaleDateString("en-MY", {
                                    day: "2-digit",
                                    month: "short",
                                })
                            }
                        />

                        <YAxis
                            axisLine={false}
                            tickLine={false}
                            allowDecimals={false}
                            tick={{ fill: "var(--color-text-tertiary)", fontSize: 12 }}
                        />

                        <Tooltip
                            cursor={{ stroke: "#A1A1AA", strokeWidth: 1, strokeDasharray: "4 4" }}
                        />

                        <Area
                            type="monotone"
                            dataKey="completedTasks"
                            name="Completed Tasks"
                            stroke="#5750F1"
                            strokeWidth={2}
                            fill="url(#background)"
                            dot={false}
                            activeDot={{ r: 4, fill: "#5750F1", stroke: "#fff", strokeWidth: 2 }}
                        />

                        <Area
                            type="monotone"
                            dataKey="totalTasks"
                            name="Total Tasks"
                            stroke="#D8B4FE"
                            strokeWidth={2}
                            fill="transparent"
                            dot={false}
                            activeDot={{ r: 4, fill: "#D8B4FE", stroke: "#fff", strokeWidth: 2 }}
                        />
                    </AreaChart>
                </ChartContainer>
            </div>
            <section className="grid grid-cols-1 gap-1 rounded-[14px] sm:grid-cols-2">
                {/* In Progress Tasks */}
                <div className="flex min-h-42 flex-col justify-between rounded-xl border-[0.5px] border-card-border bg-card-background px-4 py-5 lg:h-auto">
                    <div className="relative flex w-full flex-wrap items-center justify-between gap-3 border-b border-dashed border-card-border pb-3">
                        <p className="text-sm leading-5 font-medium tracking-[-0.15px] text-text-tertiary">
                            In Progress Tasks
                        </p>
                        <span className="flex size-7.5 items-center justify-center rounded-lg border border-border-secondary-alt bg-card-background p-1 text-icon-secondary">
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width="16"
                                height="16"
                                viewBox="0 0 16 16"
                                fill="none"
                                className="size-4"
                            >
                                <circle
                                    cx="7.99967"
                                    cy="4.00016"
                                    r="2.66667"
                                    stroke="currentColor"
                                    strokeWidth="1.2"
                                />
                                <path
                                    d="M13.334 11.666c0 1.657 0 3-5.334 3-5.333 0-5.333-1.343-5.333-3 0-1.656 2.388-3 5.333-3 2.946 0 5.334 1.344 5.334 3z"
                                    stroke="currentColor"
                                    strokeWidth="1.2"
                                />
                            </svg>
                        </span>
                    </div>

                    <div className="p-0 text-text-primary">
                        <div className="flex items-start justify-between gap-3">
                            <h2 className="text-xl font-semibold tracking-[-0.2px] text-text-primary md:text-2xl md:leading-8">
                                {completionSummary.inProgressTasks}
                            </h2>
                        </div>
                        <p className="mt-1 text-sm leading-5 tracking-[-0.15px] text-text-tertiary">
                            Today
                        </p>
                    </div>
                </div>

                {/* Completed Tasks */}
                <div className="flex min-h-42 flex-col justify-between rounded-xl border-[0.5px] border-card-border bg-card-background px-4 py-5 lg:h-auto">
                    <div className="relative flex w-full flex-wrap items-center justify-between gap-3 border-b border-dashed border-card-border pb-3">
                        <p className="text-sm leading-5 font-medium tracking-[-0.15px] text-text-tertiary">
                            Completed Tasks
                        </p>
                        <span className="flex size-7.5 items-center justify-center rounded-lg border border-border-secondary-alt bg-card-background p-1 text-icon-secondary">
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width="14"
                                height="14"
                                viewBox="0 0 14 14"
                                fill="none"
                                className="size-4"
                            >
                                <g
                                    clipPath="url(#clip0_23793_11479)"
                                    stroke="currentColor"
                                    strokeWidth="1.2"
                                >
                                    <path d="M1.167 7c0-2.75 0-4.125.854-4.98.855-.853 2.23-.853 4.98-.853 2.75 0 4.124 0 4.978.854.855.854.855 2.229.855 4.979s0 4.125-.855 4.979c-.854.854-2.229.854-4.979.854s-4.124 0-4.979-.854c-.854-.854-.854-2.23-.854-4.98z" />
                                    <path
                                        d="M4.083 8.167l1.048-1.258c.416-.498.623-.748.896-.748.274 0 .481.25.897.748l.152.182c.415.499.623.748.896.748s.48-.25.896-.748l1.048-1.258"
                                        strokeLinecap="round"
                                    />
                                </g>
                                <defs>
                                    <clipPath id="clip0_23793_11479">
                                        <path fill="#fff" d="M0 0H14V14H0z" />
                                    </clipPath>
                                </defs>
                            </svg>
                        </span>
                    </div>

                    <div className="p-0 text-text-primary">
                        <div className="flex items-start justify-between gap-3">
                            <h2 className="text-xl font-semibold tracking-[-0.2px] text-text-primary md:text-2xl md:leading-8">
                                {completionSummary.completedTasks}
                            </h2>
                        </div>
                        <p className="mt-1 text-sm leading-5 tracking-[-0.15px] text-text-tertiary">
                            Today
                        </p>
                    </div>
                </div>

                {/* Cancelled Tasks */}
                <div className="flex min-h-42 flex-col justify-between rounded-xl border-[0.5px] border-card-border bg-card-background px-4 py-5 lg:h-auto">
                    <div className="relative flex w-full flex-wrap items-center justify-between gap-3 border-b border-dashed border-card-border pb-3">
                        <p className="text-sm leading-5 font-medium tracking-[-0.15px] text-text-tertiary">
                            Cancelled Tasks
                        </p>
                        <span className="flex size-7.5 items-center justify-center rounded-lg border border-border-secondary-alt bg-card-background p-1 text-icon-secondary">
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width="16"
                                height="16"
                                viewBox="0 0 16 16"
                                fill="none"
                                className="size-4"
                            >
                                <g
                                    clipPath="url(#clip0_24331_46405)"
                                    stroke="currentColor"
                                    strokeWidth="1.2"
                                >
                                    <path
                                        d="M13.333 10.368a6.14 6.14 0 11-7.702-7.702"
                                        strokeLinecap="round"
                                    />
                                    <path d="M14.608 6.632a7.568 7.568 0 00-5.24-5.24c-1.096-.306-2.035.644-2.035 1.782v4.463c0 .569.461 1.03 1.03 1.03h4.463c1.137 0 2.088-.94 1.782-2.035z" />
                                </g>
                                <defs>
                                    <clipPath id="clip0_24331_46405">
                                        <path fill="#fff" d="M0 0H16V16H0z" />
                                    </clipPath>
                                </defs>
                            </svg>
                        </span>
                    </div>

                    <div className="p-0 text-text-primary">
                        <div className="flex items-start justify-between gap-3">
                            <h2 className="text-xl font-semibold tracking-[-0.2px] text-text-primary md:text-2xl md:leading-8">
                                {completionSummary.cancelledTasks}
                            </h2>
                        </div>
                        <p className="mt-1 text-sm leading-5 tracking-[-0.15px] text-text-tertiary">
                            Today
                        </p>
                    </div>
                </div>

                {/* Completion Rate */}
                <div className="flex min-h-42 flex-col justify-between rounded-xl border-[0.5px] border-card-border bg-card-background px-4 py-5 lg:h-auto">
                    <div className="relative flex w-full flex-wrap items-center justify-between gap-3 border-b border-dashed border-card-border pb-3">
                        <p className="text-sm leading-5 font-medium tracking-[-0.15px] text-text-tertiary">
                            Completion Rate
                        </p>
                        <span className="flex size-7.5 items-center justify-center rounded-lg border border-border-secondary-alt bg-card-background p-1 text-icon-secondary">
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width="14"
                                height="14"
                                viewBox="0 0 14 14"
                                fill="none"
                                className="size-4"
                            >
                                <path
                                    d="M1.75 6.417c0-2.188 0-3.282.557-4.048.18-.248.398-.466.645-.645.767-.557 1.86-.557 4.048-.557 2.187 0 3.281 0 4.048.557.247.18.465.397.645.645.557.766.557 1.86.557 4.048v1.166c0 2.188 0 3.281-.557 4.048-.18.248-.398.465-.645.645-.767.557-1.86.557-4.048.557-2.187 0-3.281 0-4.048-.557a2.917 2.917 0 01-.645-.645c-.557-.767-.557-1.86-.557-4.048V6.416z"
                                    stroke="currentColor"
                                    strokeWidth="1.2"
                                />
                                <path
                                    d="M4.083 5.25h5.833"
                                    stroke="currentColor"
                                    strokeWidth="1.5"
                                    strokeLinecap="round"
                                />
                            </svg>
                        </span>
                    </div>

                    <div className="p-0 text-text-primary">
                        <div className="flex items-start justify-between gap-3">
                            <h2 className="text-xl font-semibold tracking-[-0.2px] text-text-primary md:text-2xl md:leading-8">
                                {completionSummary.completionRate}%
                            </h2>
                        </div>
                        <p className="mt-1 text-sm leading-5 tracking-[-0.15px] text-text-tertiary">
                            Today
                        </p>
                    </div>
                </div>
            </section>
        </section>
    );
}