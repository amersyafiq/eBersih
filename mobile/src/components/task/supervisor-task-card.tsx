import { useRateAssignment } from '@/src/lib/api/task';
import { AssignmentTask } from '@/src/lib/api/task/types';
import { Badge, Button, Card, Chip, Dialog, Text } from 'panelui-native';
import React, { useState } from 'react';
import { View } from 'react-native';

const RATINGS = [
    { value: 0, label: 'Kotor', variant: 'destructive' },
    { value: 1, label: 'Kurang Bersih', variant: 'warning' },
    { value: 2, label: 'Bersih', variant: 'success' },
] as const;

export function SupervisorTaskCard({ task }: { task: AssignmentTask }) {
    const [open, setOpen] = useState(false);
    const [choice, setChoice] = useState<number | null>(null);
    const { mutate, isPending, error, reset } = useRateAssignment();
    // 0 is a real rating, so don't test for truthiness
    const rated = RATINGS.find((r) => r.value === task.CleanRating);

    const submit = () => {
        if (choice === null) return;
        mutate({ assignId: task.AssignID, rating: choice }, { onSuccess: () => setOpen(false) });
    };

    return (
        <Card className="p-4 gap-2 bg-secondary/30 border-border">
            <Text weight="semibold">{task.TaskName}</Text>
            <Text size="xs" muted>
                {task.CleanerName ?? 'Cleaner'} • {task.StartTime?.slice(0, 5) ?? '--:--'} - {task.EndTime?.slice(0, 5) ?? '--:--'}
            </Text>
            <View className="flex-row items-center justify-between">
                <Text size="xs" muted>ID: #{task.AssignID}</Text>
                {rated ? (
                    <Badge variant={rated.variant}>{`${rated.value} - ${rated.label}`}</Badge>
                ) : (
                    <Button size="sm" className="rounded-full" onPress={() => { setChoice(null); reset(); setOpen(true); }}>
                        Rate
                    </Button>
                )}
            </View>

            <Dialog open={open} onOpenChange={setOpen}>
                <Dialog.Content className="gap-4">
                    <Dialog.Title>Rate cleanliness</Dialog.Title>
                    <Dialog.Description>
                        {`${task.TaskName}, ${task.SpaceName}. A rating cannot be changed after you submit it.`}
                    </Dialog.Description>
                    <View className="flex-row flex-wrap gap-2">
                        {RATINGS.map((r) => (
                            <Chip key={r.value} variant="outline" selected={choice === r.value} onPress={() => setChoice(r.value)}>
                                {`${r.value} - ${r.label}`}
                            </Chip>
                        ))}
                    </View>
                    {error && <Text size="xs" className="text-destructive">{error.message}</Text>}
                    <Button size="lg" disabled={choice === null || isPending} onPress={submit}>
                        {isPending ? 'Submitting...' : 'Submit rating'}
                    </Button>
                </Dialog.Content>
            </Dialog>
        </Card>
    );
}
