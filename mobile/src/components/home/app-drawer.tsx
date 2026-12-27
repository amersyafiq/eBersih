import { useCurrentUser, useLogout } from '@/src/lib/api/auth';
import { Href, useRouter } from 'expo-router';
import { Button, Drawer, Item, MenuIcon } from 'panelui-native';
import React, { useState } from 'react';
import { Alert, Pressable } from 'react-native';

export function AppDrawer() {
    const [open, setOpen] = useState(false);
    const router = useRouter();
    const logout = useLogout();
    const { data: user } = useCurrentUser();

    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    const go = (href: Href) => {
        setOpen(false);
        router.navigate(href);
    };

    const links: [string, Href][] = [
        ['Home', '/(tabs)'],
        [user?.Category === 'Penyelia' ? 'Tasks to Rate' : "Today's Tasks", { pathname: '/task/[date]', params: { date: today } }],
        ['Scan Room QR', { pathname: '/task/scan-qr', params: { date: today } }],
        ['Report', '/(tabs)/report'],
        ['Leave Request', '/(tabs)/request'],
        ['Profile & Settings', '/(tabs)/profile'],
    ];

    const confirmLogout = () =>
        Alert.alert('Log out', 'Are you sure you want to log out?', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Log out', style: 'destructive', onPress: () => { setOpen(false); void logout(); } },
        ]);

    return (
        <Drawer open={open} onOpenChange={setOpen}>
            <Drawer.Trigger>
                <Button variant="outline" accessibilityLabel="Open menu" className="shadow-none border-border rounded-full h-14 min-w-14 w-fit px-4.5" size="lg">
                    <MenuIcon size={20} />
                </Button>
            </Drawer.Trigger>
            <Drawer.Content>
                <Drawer.Header title={user?.Fullname ?? 'eBersih'} description={user?.Category ?? user?.Role ?? ''} />
                <Drawer.Body>
                    {links.map(([label, href]) => (
                        <Pressable key={label} accessibilityRole="button" onPress={() => go(href)}>
                            <Item>
                                <Item.Content>
                                    <Item.Title>{label}</Item.Title>
                                </Item.Content>
                            </Item>
                        </Pressable>
                    ))}
                </Drawer.Body>
                <Drawer.Footer>
                    <Button variant="destructive" className="flex-1" onPress={confirmLogout}>Log out</Button>
                </Drawer.Footer>
            </Drawer.Content>
        </Drawer>
    );
}
