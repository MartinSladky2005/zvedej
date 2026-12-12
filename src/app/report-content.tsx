import { Captcha, captchaRequired } from '../components/Captcha';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { Banner, Button, Field, Header, IconButton, ListGroup, ListItem, Screen, T } from '../components/ui';
import { OPERATOR } from '../data/legal';
import { api } from '../lib/api';
import type { TKey } from '../lib/i18n';
import { radius } from '../lib/theme';
import type { IllegalCategory } from '../lib/types';
import { useSettings } from '../providers/SettingsProvider';

const CATEGORIES: IllegalCategory[] = ['illegal', 'hate', 'violence', 'csam', 'privacy', 'copyright', 'fraud', 'other'];
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/**
 * Veřejný formulář pro nahlášení nezákonného obsahu (čl. 16 nařízení 2022/2065 – DSA).
 * Funguje i bez účtu: zvenku na adrese …/report-content, v aplikaci z Nastavení a z Provozovatel a kontakt.
 * Obsahuje náležitosti podle čl. 16 odst. 2: vysvětlení, přesné umístění, jméno a e-mail
 * (kromě obsahu zneužívajícího děti) a prohlášení o dobré víře.
 */
export default function ReportContentScreen() {
  const { t, colors } = useSettings();
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState<IllegalCategory | null>(null);
  const [explanation, setExplanation] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [goodFaith, setGoodFaith] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const useCaptcha = captchaRequired && api.mode === 'supabase';
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [captchaKey, setCaptchaKey] = useState(0);

  const csam = category === 'csam';
  const contactOk = csam || (name.trim().length > 1 && EMAIL.test(email.trim()));
  const ready =
    location.trim().length >= 3 &&
    !!category &&
    explanation.trim().length >= 10 &&
    contactOk &&
    goodFaith &&
    (!useCaptcha || !!captcha);

  const send = async () => {
    if (!ready || !category) return;
    setBusy(true);
    setError(null);
    try {
      await api.submitPublicReport({
        location: location.trim(),
        category,
        explanation: explanation.trim(),
        name: name.trim(),
        email: email.trim(),
        goodFaith,
        captchaToken: useCaptcha ? captcha : null,
      });
      setSent(true);
    } catch (e) {
      const msg = (e as Error)?.message ?? '';
      setError(msg.includes('RATE_LIMIT') ? t('dsa.rateLimit') : t('dsa.failed', { email: OPERATOR.email }));
    } finally {
      setBusy(false);
      if (useCaptcha) {
        setCaptcha(null);
        setCaptchaKey((k) => k + 1);
      }
    }
  };

  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <Screen>
      <Header left={<IconButton name="chevron-back" onPress={back} label={t('common.back')} />} title={t('dsa.title')} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
          {sent ? (
            <View style={{ alignItems: 'center', gap: 12, paddingVertical: 32 }}>
              <Ionicons name="checkmark-circle" size={56} color={colors.success} />
              <T v="h2" style={{ textAlign: 'center' }}>
                {t('dsa.sentTitle')}
              </T>
              <T muted style={{ textAlign: 'center' }}>
                {csam && !email.trim() ? t('dsa.sentTextAnon') : t('dsa.sentText')}
              </T>
              <Button title={t('common.close')} onPress={back} style={{ alignSelf: 'stretch', marginTop: 8 }} />
            </View>
          ) : (
            <>
              <T muted>{t('dsa.intro')}</T>
              <Banner icon="alert-circle-outline" text={t('dsa.emergency')} />

              <Field
                label={t('dsa.location')}
                hint={t('dsa.locationHint')}
                value={location}
                onChangeText={setLocation}
                maxLength={1000}
                autoCapitalize="none"
              />

              <T v="label" muted>
                {t('dsa.category')}
              </T>
              <View style={{ gap: 6 }}>
                {CATEGORIES.map((c) => {
                  const on = category === c;
                  return (
                    <Pressable
                      key={c}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      onPress={() => setCategory(c)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 10,
                        paddingVertical: 10,
                        paddingHorizontal: 14,
                        borderRadius: radius.md, borderCurve: 'continuous',
                        borderWidth: 1.5,
                        borderColor: on ? colors.primary : colors.border,
                        backgroundColor: on ? colors.primarySoft : colors.surface,
                      }}
                    >
                      <Ionicons
                        name={on ? 'radio-button-on' : 'radio-button-off'}
                        size={20}
                        color={on ? colors.primaryText : colors.textMuted}
                      />
                      <T style={{ flex: 1, fontWeight: on ? '700' : '500' }}>{t(`dsa.cat.${c}` as TKey)}</T>
                    </Pressable>
                  );
                })}
              </View>

              <Field
                label={t('dsa.explanation')}
                hint={t('dsa.explanationHint')}
                value={explanation}
                onChangeText={setExplanation}
                multiline
                maxLength={500}
              />

              <Field
                label={csam ? `${t('dsa.name')} (${t('dsa.optional')})` : t('dsa.name')}
                value={name}
                onChangeText={setName}
                maxLength={120}
                autoComplete="name"
              />
              <Field
                label={csam ? `${t('dsa.email')} (${t('dsa.optional')})` : t('dsa.email')}
                hint={csam ? t('dsa.csamHint') : t('dsa.emailHint')}
                value={email}
                onChangeText={setEmail}
                maxLength={200}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
              />

              <ListGroup>
                <ListItem icon="checkmark-done-outline" title={t('dsa.goodFaith')} toggle={goodFaith} onToggle={setGoodFaith} />
              </ListGroup>

              {useCaptcha && <Captcha key={captchaKey} onToken={setCaptcha} />}
              {error ? <Banner icon="warning-outline" text={error} /> : null}
              <Button title={t('dsa.send')} icon="flag-outline" kind="danger" onPress={send} loading={busy} disabled={!ready} />
              <T v="caption" muted>
                {t('dsa.footer', { email: OPERATOR.email })}
              </T>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
