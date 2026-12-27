import { Alert, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar, Button, Card, Separator, Item, PANEL_THEMES, Switch, Text, useThemeMode } from 'panelui-native';
import { useCurrentUser, useLogout } from '@/src/lib/api/auth';

export default function ProfileScreen() {
    const insets = useSafeAreaInsets();
    const { family, mode, setFamily, toggleMode } = useThemeMode();
    const logout = useLogout();
    const { data: user, isError, refetch } = useCurrentUser();

    const details: [string, string | null | undefined][] = [
        ['Email', user?.Email],
        ['Phone', user?.PhoneNo],
        ['Category', user?.Category],
        ['Shift', user?.Shift],
        ['Company', user?.company?.CompanyName],
        ['Zone', user?.zone?.ZoneName],
        ['Campus', user?.campus?.CampusName],
    ];

    const confirmLogout = () =>
        Alert.alert('Log out', 'Are you sure you want to log out?', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Log out', style: 'destructive', onPress: () => { void logout(); } },
        ]);

    return (
        <ScrollView
            className="flex-1 bg-background"
            contentContainerStyle={{
                paddingTop: insets.top + 16,
                paddingBottom: 32,
                paddingHorizontal: 16,
                gap: 24,
            }}
        >
            <Text size="3xl" weight="bold">
                Profile
            </Text>

            <Card className="p-4 gap-3">
                <View className="flex-row items-center gap-3">
                    <Avatar fallback={user?.Fullname?.charAt(0) ?? '?'} size="lg" />
                    <View className="flex-1">
                        <Text weight="semibold">{user?.Fullname ?? (isError ? 'Could not load profile' : 'Loading...')}</Text>
                        <Text size="xs" muted>{user?.Role}</Text>
                    </View>
                    {isError && <Button size="sm" variant="outline" onPress={() => { void refetch(); }}>Retry</Button>}
                </View>
                <Separator />
                {details.map(([label, value]) => (
                    <View key={label} className="flex-row justify-between gap-4">
                        <Text size="sm" muted>{label}</Text>
                        <Text size="sm" weight="medium" className="flex-1 text-right">{value || '–'}</Text>
                    </View>
                ))}
            </Card>

            <View className="gap-3">
                <Text size="sm" weight="medium" muted className="uppercase tracking-wider">
                    Theme
                </Text>

                {/* Built from PANEL_THEMES rather than a hardcoded list, so a family
            you write yourself appears here as soon as it is registered. */}
                <View className="flex-row gap-4">
                    {PANEL_THEMES.map((entry) => {
                        const selected = entry.id === family.id;
                        return (
                            <Pressable
                                key={entry.id}
                                accessibilityRole="radio"
                                accessibilityState={{ selected }}
                                accessibilityLabel={entry.name}
                                onPress={() => setFamily(entry.id)}
                                className="items-center gap-2"
                            >
                                <View className={selected ? 'rounded-full border-2 border-ring p-0.5' : 'p-0.5'}>
                                    <View
                                        className="h-10 w-10 rounded-full border border-border"
                                        style={{ backgroundColor: entry.swatch[mode === 'dark' ? 1 : 0] }}
                                    />
                                </View>
                                <Text size="sm" muted={!selected}>
                                    {entry.name}
                                </Text>
                            </Pressable>
                        );
                    })}
                </View>

                <Card>
                    {/* `toggleMode` keeps the current family, so someone in Moon dark
              who taps this lands in Moon light rather than default light. */}
                    <Item>
                        <Item.Content>
                            <Item.Title>Dark mode</Item.Title>
                            <Item.Description>Currently {mode}</Item.Description>
                        </Item.Content>
                        <Item.Actions>
                            <Switch
                                value={mode === 'dark'}
                                onValueChange={toggleMode}
                                accessibilityLabel="Dark mode"
                                accessibilityHint={`Currently ${mode}`}
                            />
                        </Item.Actions>
                    </Item>
                </Card>
            </View>

            <Button variant="destructive" onPress={confirmLogout}>
                Logout
            </Button>

        </ScrollView>
    );
}
