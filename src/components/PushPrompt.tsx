import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { needsHomeScreen, pushSupported, registerDevice, requestNotificationPermission } from '../lib/push';
import { radius, rounded } from '../lib/theme';
import { useAuth } from '../providers/AuthProvider';
import { useSettings } from '../providers/SettingsProvider';
import { Button, Row, T } from './ui';

/**
 * Výzva „Zapnout upozornění“ u zpráv a přátel (jen web, dokud se uživatel nerozhodne).
 * Povolení se musí vyžádat přímo klepnutím – Safari se jinak vůbec nezeptá.
 */
export function PushPrompt() {
  const { t, settings, update, colors } = useSettings();
  const { session } = useAuth();
  // po klepnutí na „Povolit“ už výzvu nezobrazujeme (rozhodnutí si pamatuje prohlížeč)
  const [answered, setAnswered] = useState(false);
  const names = { social: t('push.channelSocial'), reminders: t('push.channelReminders') };

  const state: 'hidden' | 'ask' | 'home' =
    !session || session.isAnonymous || settings.pushPromptDismissed || answered
      ? 'hidden'
      : needsHomeScreen()
        ? 'home'
        : pushSupported && Notification.permission === 'default'
          ? 'ask'
          : 'hidden';

  if (state === 'hidden') return null;
  const dismiss = () => {
    update({ pushPromptDismissed: true });
  };

  return (
    <View style={{ paddingHorizontal: 16, paddingTop: 4 }}>
      <View style={{ backgroundColor: colors.primarySoft, ...rounded(radius.md), padding: 12, gap: 10 }}>
        <Row gap={10} style={{ alignItems: 'flex-start' }}>
          <Ionicons name="notifications-outline" size={22} color={colors.primaryText} />
          <T v="small" style={{ flex: 1 }}>
            {state === 'home' ? t('push.homeScreen') : t('push.promptText')}
          </T>
          <Pressable accessibilityRole="button" accessibilityLabel={t('common.close')} onPress={dismiss} hitSlop={10}>
            <Ionicons name="close" size={18} color={colors.textMuted} />
          </Pressable>
        </Row>
        {state === 'ask' && (
          <Button
            small
            icon="notifications"
            title={t('push.allow')}
            onPress={async () => {
              const ok = await requestNotificationPermission(names);
              if (ok)
                await registerDevice(settings.lang, { coach: settings.notifyCoach, messages: settings.notifyMessages }, names);
              setAnswered(true);
            }}
          />
        )}
      </View>
    </View>
  );
}
