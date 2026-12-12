import { Captcha, captchaRequired } from '../components/Captcha';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BarbellLogo } from '../components/Logo';
import { Banner, Button, Field, Row, Segmented, T } from '../components/ui';
import { api } from '../lib/api';
import { LANG_LABELS, type Lang } from '../lib/i18n';
import { BLUE } from '../lib/theme';
import { useIsDesktop } from '../lib/layout';
import { ageOn, consentAge, MIN_AGE, parseBirthDate } from '../lib/age';
import { LEGAL_UPDATED } from '../data/legal';
import type { Country } from '../lib/types';
import { ParentNote } from '../components/ParentNote';
import { useSettings } from '../providers/SettingsProvider';

export default function AuthScreen() {
  const { t, colors, settings, update } = useSettings();
  const desktop = useIsDesktop();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [bDay, setBDay] = useState('');
  const [bMonth, setBMonth] = useState('');
  const [bYear, setBYear] = useState('');
  const [consent, setConsent] = useState(false);
  const [guestBusy, setGuestBusy] = useState(false);
  const [country, setCountry] = useState<Country>(settings.lang === 'sk' ? 'SK' : 'CZ');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const notify = (m: string) => setMsg(m);
  // CAPTCHA (Cloudflare Turnstile): token platí na jeden pokus, po každém se widget obnoví
  const useCaptcha = captchaRequired && api.mode === 'supabase';
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [captchaKey, setCaptchaKey] = useState(0);
  const renewCaptcha = () => {
    setCaptcha(null);
    setCaptchaKey((k) => k + 1);
  };
  const needCaptcha = () => {
    if (useCaptcha && !captcha) {
      notify(t('auth.captcha'));
      return true;
    }
    return false;
  };

  const submit = async () => {
    if (!email.includes('@') || password.length < 6) return notify(t('auth.invalid'));
    if (needCaptcha()) return;
    setBusy(true);
    setMsg(null);
    try {
      if (mode === 'login') await api.signIn(email, password, captcha);
      else {
        const birthDate = parseBirthDate(bDay, bMonth, bYear);
        if (!firstName.trim() || !lastName.trim()) return notify(t('auth.nameRequired'));
        if (!birthDate) return notify(t('auth.birthInvalid'));
        const age = ageOn(birthDate, new Date());
        if (age < MIN_AGE) return notify(t('auth.underAge'));
        if (!consent) return notify(t('auth.consentRequired'));
        const r = await api.signUp({
          email,
          password,
          firstName,
          lastName,
          birthDate,
          termsAcceptedAt: new Date().toISOString(),
          country,
          termsVersion: LEGAL_UPDATED,
          captchaToken: captcha,
        });
        if (r.needsConfirmation)
          notify(age < consentAge(country) ? `${t('auth.checkEmail')}\n\n${t('parent.afterSignup')}` : t('auth.checkEmail'));
      }
    } catch (e: any) {
      const m = String(e?.message ?? '');
      notify(m.includes('UNDER_AGE') ? t('auth.underAge') : m || t('common.error'));
    } finally {
      setBusy(false);
      if (useCaptcha) renewCaptcha();
    }
  };

  const numField = (
    value: string,
    set: (v: string) => void,
    label: string,
    placeholder: string,
    max: number,
    flex: number,
    autoComplete: 'birthdate-day' | 'birthdate-month' | 'birthdate-year',
  ) => (
    <Field
      label={label}
      value={value}
      onChangeText={(v) => set(v.replace(/\D/g, '').slice(0, max))}
      placeholder={placeholder}
      keyboardType="number-pad"
      autoComplete={autoComplete}
      maxLength={max}
      style={{ flex }}
      inputStyle={{ textAlign: 'center' }}
    />
  );

  return (
    // na počítači: vlevo modrá úvodní plocha s logem, vpravo formulář
    <View style={{ flex: 1, backgroundColor: colors.bg, flexDirection: desktop ? 'row' : 'column' }}>
      <LinearGradient colors={[BLUE[500], BLUE[800]]} style={desktop ? { flex: 1, justifyContent: 'center' } : styles.hero}>
        <SafeAreaView edges={['top']} style={{ alignItems: 'center', gap: 6, paddingBottom: 28, paddingTop: 24 }}>
          <BarbellLogo size={150} color="#FFFFFF" accent={BLUE[200]} />
          <T v="h1" color="#FFFFFF" style={{ fontSize: 40, fontWeight: '900' }}>
            Zvedej
          </T>
          <T color="rgba(255,255,255,0.85)" style={{ textAlign: 'center', paddingHorizontal: 32 }}>
            {t('auth.subtitle')}
          </T>
        </SafeAreaView>
      </LinearGradient>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={desktop ? { width: 520, justifyContent: 'center' } : { flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={[{ padding: 20, gap: 12 }, desktop && { padding: 48, flexGrow: 1, justifyContent: 'center' }]}
          keyboardShouldPersistTaps="handled"
        >
          {useCaptcha && <Captcha key={captchaKey} onToken={setCaptcha} />}
          {mode === 'login' && (
            <View style={{ gap: 8, marginBottom: 6 }}>
              <Button
                title={t('guest.start')}
                loading={guestBusy}
                onPress={async () => {
                  if (needCaptcha()) return;
                  setGuestBusy(true);
                  try {
                    await api.signInGuest(captcha);
                  } catch (e: any) {
                    notify(e?.message ?? t('common.error'));
                  } finally {
                    setGuestBusy(false);
                    if (useCaptcha) renewCaptcha();
                  }
                }}
                style={{ minHeight: 54, borderRadius: 16, borderCurve: 'continuous', backgroundColor: colors.accent }}
              />
              <T v="caption" muted style={{ textAlign: 'center' }}>
                {t('guest.startHint')}
              </T>
              <Row gap={10} style={{ marginTop: 10 }}>
                <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
                <T v="caption" muted>
                  {t('guest.orLogin')}
                </T>
                <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
              </Row>
            </View>
          )}
          <T v="h2">{mode === 'login' ? t('auth.login') : t('auth.register')}</T>
          {mode === 'register' && (
            <Row gap={10}>
              <Field
                label={t('auth.firstName')}
                value={firstName}
                onChangeText={setFirstName}
                style={{ flex: 1 }}
                autoComplete="given-name"
              />
              <Field
                label={t('auth.lastName')}
                value={lastName}
                onChangeText={setLastName}
                style={{ flex: 1 }}
                autoComplete="family-name"
              />
            </Row>
          )}
          {mode === 'register' && (
            <View style={{ gap: 6 }}>
              <T v="label" muted>
                {t('auth.birthDate')}
              </T>
              <Row gap={10}>
                {numField(bDay, setBDay, '', t('auth.dd'), 2, 1, 'birthdate-day')}
                {numField(bMonth, setBMonth, '', t('auth.mm'), 2, 1, 'birthdate-month')}
                {numField(bYear, setBYear, '', t('auth.yyyy'), 4, 1.6, 'birthdate-year')}
              </Row>
              <ParentNote day={bDay} month={bMonth} year={bYear} country={country} />
            </View>
          )}
          {mode === 'register' && (
            <View style={{ gap: 6 }}>
              <T v="label" muted>
                {t('auth.country')}
              </T>
              <Segmented<Country>
                value={country}
                onChange={setCountry}
                options={[
                  { key: 'CZ', label: t('auth.countryCZ') },
                  { key: 'SK', label: t('auth.countrySK') },
                  { key: 'OTHER', label: t('auth.countryOther') },
                ]}
              />
            </View>
          )}
          <Field
            label={t('auth.email')}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
          />
          <Field
            label={t('auth.password')}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            onSubmitEditing={submit}
          />
          {mode === 'register' && (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: consent }}
              onPress={() => setConsent(!consent)}
              style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', paddingVertical: 4 }}
            >
              <Ionicons
                name={consent ? 'checkbox' : 'square-outline'}
                size={24}
                color={consent ? colors.primary : colors.textMuted}
              />
              <T v="small" style={{ flex: 1, lineHeight: 20 }}>
                {t('auth.consentPre')}
                <T v="small" color={colors.primary} style={{ fontWeight: '700' }} onPress={() => router.push('/legal/terms')}>
                  {t('auth.consentTerms')}
                </T>
                {t('auth.consentMid')}
                <T v="small" color={colors.primary} style={{ fontWeight: '700' }} onPress={() => router.push('/legal/privacy')}>
                  {t('auth.consentPrivacy')}
                </T>
                {t('auth.consentAge')}
              </T>
            </Pressable>
          )}
          {msg && <Banner text={msg} />}
          <Button title={mode === 'login' ? t('auth.login') : t('auth.register')} onPress={submit} loading={busy} />
          <Button
            kind="ghost"
            title={mode === 'login' ? t('auth.toRegister') : t('auth.toLogin')}
            onPress={() => setMode(mode === 'login' ? 'register' : 'login')}
          />
          {mode === 'login' && api.mode === 'supabase' && (
            <Button
              kind="ghost"
              small
              title={t('auth.forgot')}
              onPress={async () => {
                if (!email.includes('@')) return notify(t('auth.invalid'));
                if (needCaptcha()) return;
                try {
                  await api.resetPassword(email, captcha);
                  notify(t('auth.resetSent'));
                } catch (e: any) {
                  notify(e?.message ?? t('common.error'));
                } finally {
                  if (useCaptcha) renewCaptcha();
                }
              }}
            />
          )}
          <Row style={{ justifyContent: 'center' }} gap={4}>
            <Button kind="ghost" small title={t('legal.terms')} onPress={() => router.push('/legal/terms')} />
            <Button kind="ghost" small title={t('legal.privacy')} onPress={() => router.push('/legal/privacy')} />
          </Row>
          {api.mode === 'demo' && (
            <>
              <Banner text={t('common.demo')} />
              <Button kind="secondary" icon="flash-outline" title={t('auth.demo')} onPress={() => api.signInDemo?.()} />
            </>
          )}
          <Row style={{ justifyContent: 'center', marginTop: 8 }} gap={16}>
            {(Object.keys(LANG_LABELS) as Lang[]).map((l) => (
              <Button
                key={l}
                kind={settings.lang === l ? 'secondary' : 'ghost'}
                small
                title={LANG_LABELS[l]}
                onPress={() => update({ lang: l })}
              />
            ))}
          </Row>
          <T v="caption" muted style={{ textAlign: 'center', marginTop: 12 }}>
            {t('app.by')}
          </T>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
});
