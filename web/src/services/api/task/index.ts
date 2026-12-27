import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { request } from "../request";

export interface Task { TaskID: number; TaskName: string; TaskType: string; RequiredCategory: string; DurationBasis: string; DurationValue: number; IsActive: boolean }
export interface TaskGroup { TaskGroupID: number; TaskGroupName: string; Description: string | null; IsActive: boolean }
export interface GroupTask { TaskGroupID: number; TaskID: number; FrequencyType: string; FrequencyValue: number | null; Slot: string | null }
export interface SpaceRow { SpaceID: number; SpaceCode: string; SpaceName: string; SpaceType: string | null; SpaceDescription: string | null; SpaceArea: number | null; SpaceEPU: number | null;FloorName: string; BlockName: string; TaskGroupID: number | null }

const useGet = <T,>(path: string) => useQuery({ queryKey: ["task", path], queryFn: () => request<T>(`/api/task${path}`) });

export const useTasks = () => useGet<Task[]>("/");
export const useTaskGroups = () => useGet<TaskGroup[]>("/groups");
export const useGroupTasks = (id: number) => useGet<GroupTask[]>(`/groups/${id}/tasks`);
export const useSpaces = () => useGet<SpaceRow[]>("/spaces");

export function useTaskMutation() {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (v: { path: string; method: "POST" | "PUT" | "DELETE"; body?: unknown }) => request(`/api/task${v.path}`, v.method, v.body),
        onSuccess: () => { toast.success("Saved"); return client.invalidateQueries({ queryKey: ["task"] }); },
        onError: (e) => toast.error(e.message),
    });
}
