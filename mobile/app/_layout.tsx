import 'react-native-reanimated';

import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as NavigationBar from 'expo-navigation-bar';
import { AppState, Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useEffect } from 'react';

import { IosTermsGate, useIosTermsAccepted } from '@/components/ios-terms-gate';
import { TeamPickerSheet } from '@/components/team-picker-sheet';
import { useMinionTheme } from '@/hooks/use-minion-theme';
import { MinionShellProvider } from '@/providers/minion-shell-provider';
import { AuthProvider, useAuth } from '@/providers/auth-provider';
import { InAppNotificationsProvider } from '@/providers/in-app-notifications-provider';
import { SpoilerFreeProvider } from '@/providers/spoiler-free-provider';
import { minionTeams } from '@/constants/teams';
import { LanguageProvider } from '@/lib/i18n';
import { requestInitialPushPermission, syncPushTokenIfAuthorized } from '@/lib/push-notifications';

export default function RootLayout() {
  return (
    <LanguageProvider>
      <SafeAreaProvider>
        <MinionShellProvider>
          <AuthProvider>
            <SpoilerFreeProvider>
              <InAppNotificationsProvider>
                <RootNavigator />
              </InAppNotificationsProvider>
            </SpoilerFreeProvider>
          </AuthProvider>
        </MinionShellProvider>
      </SafeAreaProvider>
    </LanguageProvider>
  );
}

function RootNavigator() {
  const { colorScheme, theme } = useMinionTheme();
  const navigationTheme = colorScheme === 'dark' ? DarkTheme : DefaultTheme;

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    // Edge-to-edge exposes the existing page/safe-area background beneath the bar.
    const syncNavigationBar = () => NavigationBar.setStyle(colorScheme);
    syncNavigationBar();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncNavigationBar();
    });
    return () => subscription.remove();
  }, [colorScheme]);

  return (
    <ThemeProvider
      value={{
        ...navigationTheme,
        colors: {
          ...navigationTheme.colors,
          background: theme.pageBackground,
          card: theme.surface,
          border: theme.divider,
          primary: theme.accent,
          text: theme.text,
        },
      }}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="login" />
        <Stack.Screen name="signup" />
        <Stack.Screen name="favorite-team" options={{ gestureEnabled: false }} />
        <Stack.Screen name="auth/callback" />
        <Stack.Screen name="me" />
        <Stack.Screen name="me/messages" />
        <Stack.Screen name="me/profile" />
        <Stack.Screen name="me/settings" />
      </Stack>
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
      <TeamPickerSheet />
      <AccountShellSync />
      <InitialPushPermissionRequest />
      <IosTermsGate />
    </ThemeProvider>
  );
}

function InitialPushPermissionRequest() {
  const { loading, session } = useAuth();
  // iOS는 첫 실행 약관 동의 뒤에 알림 권한을 묻는다.
  const termsAccepted = useIosTermsAccepted();
  useEffect(() => {
    if (loading || !termsAccepted) return;
    void requestInitialPushPermission()
      .then((permission) => {
        if (permission.status === 'granted' && session) void syncPushTokenIfAuthorized();
      })
      .catch((error) => console.log('[push] initial permission request failed:', error));
  }, [loading, session, termsAccepted]);
  return null;
}

function AccountShellSync() {
  const { loading, session, viewer } = useAuth();
  const { setFavoriteTeam } = useMinionTheme();
  useEffect(() => {
    if (loading) return;
    if (!session) {
      setFavoriteTeam(null);
      return;
    }
    if (viewer) setFavoriteTeam(minionTeams.find((team) => team.slug === viewer.favoriteTeamSlug) ?? null);
  }, [loading, session, setFavoriteTeam, viewer]);
  return null;
}
