import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Crypto from 'expo-crypto';
import * as WebBrowser from 'expo-web-browser';
import Svg, { Path } from 'react-native-svg';

const BASE = (process.env.EXPO_PUBLIC_API_URL || 'https://auth.zahidtech.site').replace(/\/$/, '');

async function api(route, body) {
  const res = await fetch(BASE + '/api/' + route, body && {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: BASE },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (data.retryAfter && !res.ok) throw new Error('Please try again in ' + data.retryAfter + ' seconds.');
  if (data.error) throw new Error(data.error);
  return data;
}

const labels = {
  first: 'First name',
  last: 'Last name',
  email: 'Email',
  identifier: 'Email or mobile number',
  phone: 'Mobile number',
  password: 'Password',
  confirm: 'Confirm password',
  code: '6-digit code',
  replacement: 'New value',
};

const rule = '8–25 characters, no spaces, uppercase, lowercase, number and one special character (@ # $ % & * !)';
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const passwordPattern = /^(?=.{8,25}$)(?=.*[A-Z])(?=.*[a-z])(?=.*\d)(?=.*[@#$%&*!])\S+$/;

function validMobile(value) {
  return /^(?:\+?91)?[6-9]\d{9}$/.test(String(value || '').replace(/[\s()-]/g, ''));
}

function normalizeMobileInput(value) {
  let digits = value.replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91')) digits = digits.slice(2);
  return digits.slice(0, 10);
}

const typeScale = { caption: 12, body: 14, action: 16, heading: 26 };
const appFont = Platform.select({ ios: 'System', android: 'sans-serif' });

function PasswordVisibilityIcon({ visible }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Path
        d={visible
          ? 'M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.2A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a15.7 15.7 0 0 1-3.1 3.8M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7c1 0 2-.2 2.8-.5'
          : 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zm10-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'}
        fill="none"
        stroke="#526584"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function GoogleIcon() {
  return (
    <Svg width={20} height={20} viewBox="0 0 48 48">
      <Path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15z" />
      <Path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.5l-6.6-5.1c-1.8 1.2-4.1 1.9-6.9 1.9-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44z" />
      <Path fill="#FBBC05" d="M12.6 27.9a12 12 0 0 1 0-7.8v-5.3H5.8a20 20 0 0 0 0 18.4z" />
      <Path fill="#EA4335" d="M24 11.7c3 0 5.7 1 7.8 3l5.8-5.8A19.2 19.2 0 0 0 24 4 20 20 0 0 0 5.8 14.8l6.8 5.3c1.6-4.8 6.1-8.4 11.4-8.4z" />
    </Svg>
  );
}

export default function App() {
  const [state, setState] = useState(null);
  const [page, setPage] = useState(null);
  const [loginMethod, setLoginMethod] = useState('email');
  const [forgotMethod, setForgotMethod] = useState('email');
  const [form, setForm] = useState({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  function validationError(route, extra = {}) {
    const values = { ...form, ...extra };
    const required = value => typeof value === 'string' && value.trim().length > 0;
    const validEmail = value => required(value) && value.length <= 254 && emailPattern.test(value.trim());
    const validPassword = () => required(values.password) && passwordPattern.test(values.password);
    const validPasswordPair = () => {
      if (!validPassword()) return 'Password must be 8–25 characters with uppercase, lowercase, a number and a special character, and no spaces.';
      if (values.password !== values.confirm) return 'The passwords must match.';
      return '';
    };

    if (route === 'login') {
      if (!required(values.identifier)) return loginMethod === 'email' ? 'Enter your email address.' : 'Enter your mobile number.';
      if (loginMethod === 'email' ? !validEmail(values.identifier) : !validMobile(values.identifier)) {
        return loginMethod === 'email' ? 'Enter a valid email address.' : 'Enter a valid Indian mobile number.';
      }
      if (!required(values.password)) return 'Enter your password.';
    }
    if (route === 'signup') {
      if (!required(values.first) || !required(values.last)) return 'Enter your first and last name.';
      if (values.first.trim().length > 80 || values.last.trim().length > 80) return 'Names must be 80 characters or fewer.';
      if (!validEmail(values.email)) return 'Enter a valid email address.';
      return validPasswordPair();
    }
    if (route === 'set-password' || route === 'reset-password') return validPasswordPair();
    if (route === 'forgot') {
      if (extra.method === 'email') {
        if (!validEmail(values.identifier)) return 'Enter a valid email address.';
      } else if (!validMobile(values.identifier)) {
        return 'Enter a valid Indian mobile number.';
      }
    }
    if (route === 'phone' && !validMobile(values.phone)) return 'Enter a valid 10-digit Indian mobile number.';
    if (route === 'verify' && !/^\d{6}$/.test(values.code || '')) return 'Enter the 6-digit verification code.';
    if (route === 'profile/name') {
      if (!required(values.first) || !required(values.last)) return 'Enter your first and last name.';
      if (values.first.trim().length > 80 || values.last.trim().length > 80) return 'Names must be 80 characters or fewer.';
    }
    if (route === 'profile/contact') {
      if (extra.type === 'email' ? !validEmail(values.replacement) : !validMobile(values.replacement)) {
        return extra.type === 'email' ? 'Enter a valid email address.' : 'Enter a valid 10-digit Indian mobile number.';
      }
    }
    return '';
  }

  async function run(task) {
    setBusy(true);
    setMessage('');
    try {
      const next = await task();
      if (next) {
        setState(next);
        setPage(null);
        setForm({});
        setMessage(next.message || '');
      }
    } catch (error) {
      setMessage(error.message === 'Network request failed'
        ? 'Check your internet connection.'
        : error.message);
    } finally {
      setBusy(false);
    }
  }

  const post = (route, extra = {}) => {
    const error = validationError(route, extra);
    if (error) {
      setMessage(error);
      return;
    }
    run(() => api(route, { ...form, ...extra }));
  };
  const load = () => run(() => api('state'));
  useEffect(() => { load(); }, []);

  const google = () => run(async () => {
    const verifier = Crypto.randomUUID() + Crypto.randomUUID();
    const challenge = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier);
    const result = await WebBrowser.openAuthSessionAsync(
      BASE + '/api/google/app?challenge=' + challenge,
      'zahidxtech://auth',
    );
    if (result.type !== 'success') return null;
    const query = Object.fromEntries(
      result.url.split('?')[1].split('&').map(part => part.split('=').map(decodeURIComponent)),
    );
    if (query.notice) throw new Error(query.notice);
    return api('google/exchange', { code: query.code, verifier });
  });

  const open = next => () => {
    setPage(next);
    setForm({});
    if (next === null) setLoginMethod('email');
    if (next === 'forgot') setForgotMethod('email');
    setMessage('');
  };

  const input = (name, options = {}) => {
    const passwordField = name === 'password' || name === 'confirm';
    const phoneField = name === 'phone'
      || (name === 'replacement' && page === 'phone')
      || (name === 'identifier' && page === 'forgot' && forgotMethod !== 'email')
      || (name === 'identifier' && page !== 'forgot' && state?.screen === 'login' && loginMethod === 'phone');
    const showPhonePrefix = phoneField;
    return (
      <View key={name} style={s.fieldWrap}>
        <Text style={s.fieldLabel}>{options.label || (phoneField ? 'Mobile number' : labels[name])}</Text>
        <View style={[s.inputWrap, options.multiline && s.inputWrapTall]}>
          {showPhonePrefix && (
            <View style={s.phonePrefix}>
              <Text style={s.phonePrefixText}>+91</Text>
              <View style={s.phonePrefixDivider} />
            </View>
          )}
          <TextInput
            style={[s.input, passwordField && s.passwordInput, showPhonePrefix && s.phoneInput]}
            placeholder={options.placeholder || labels[name]}
            placeholderTextColor="#91A1BA"
            value={form[name] || ''}
            onChangeText={value => {
              let nextValue = value;
              if (phoneField) nextValue = normalizeMobileInput(value);
              if (name === 'identifier' && !value.includes('@')) {
                const digits = value.replace(/\D/g, '');
                if (/^[\d\s()+-]*$/.test(value)) nextValue = normalizeMobileInput(value);
                else if (digits.length > 10 && digits.startsWith('91')) nextValue = digits.slice(2, 12);
              }
              setForm(current => ({ ...current, [name]: nextValue }));
              setMessage('');
            }}
            secureTextEntry={passwordField && !showPassword}
            autoCapitalize={name === 'first' || name === 'last' ? 'words' : 'none'}
            keyboardType={name === 'code' || phoneField ? 'number-pad'
              : name === 'email' || name === 'identifier' ? 'email-address' : 'default'}
            maxLength={phoneField ? 10 : name === 'code' ? 6 : name === 'first' || name === 'last' ? 80 : 254}
            editable={!busy}
          />
          {passwordField && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
              onPress={() => setShowPassword(value => !value)}
              style={s.eyeButton}
            >
              <PasswordVisibilityIcon visible={showPassword} />
            </Pressable>
          )}
        </View>
      </View>
    );
  };

  const button = (title, onPress, kind = 'primary', icon) => (
    <Pressable
      key={title}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [
        s[kind],
        (busy || pressed) && s.pressed,
      ]}
    >
      {icon === 'google' ? <View style={s.googleIconWrap}><GoogleIcon /></View> : null}
      <Text style={kind === 'primary' ? s.primaryText : kind === 'secondary' ? s.secondaryText : s.linkText}>
        {title}
      </Text>
    </Pressable>
  );

  function screen() {
    if (!state) {
      if (busy) {
        return (
          <View style={s.initialLoading} accessibilityLiveRegion="polite">
            <View style={s.loadingOrb}>
              <ActivityIndicator size="large" color="#0755C7" />
            </View>
            <Text style={s.loadingTitle}>Welcome to ZahidxAuth</Text>
            <Text style={s.loadingSubtitle}>Securely checking your account…</Text>
          </View>
        );
      }
      return (
        <>
          <Text style={s.title}>Unable to load your account</Text>
          <Text style={s.intro}>Check your connection, then try again.</Text>
          {button('Try again', load)}
        </>
      );
    }

    const at = state.screen;
    if (at === 'code') {
      return (
        <>
          <Text style={s.title}>Enter your code</Text>
          <Text style={s.intro}>Code sent to {state.destination}</Text>
          {input('code')}
          {button('Verify code', () => post('verify'))}
          {button('Send a new code', () => post('resend'), 'secondary')}
          {button('Go back', () => post('cancel'), 'link')}
        </>
      );
    }
    if (at === 'reset-password' || at === 'set-password') {
      return (
        <>
          <Text style={s.title}>Set a new password</Text>
          <Text style={s.intro}>Create a strong password for your account.</Text>
          {input('password')}
          {input('confirm')}
          <View style={s.ruleBox}><Text style={s.ruleText}>{rule}</Text></View>
          {button('Save password', () => post(at))}
          {button('Cancel', () => post(at === 'set-password' ? 'logout' : 'cancel'), 'link')}
        </>
      );
    }
    if (at === 'phone') {
      return (
        <>
          <Text style={s.title}>Verify mobile</Text>
          <Text style={s.intro}>Use your number for sign-in and account recovery.</Text>
          {input('phone')}
          {button('Send SMS code', () => post('phone', { method: 'sms' }))}
          {button('Send WhatsApp code', () => post('phone', { method: 'whatsapp' }), 'secondary')}
          {button('Sign out', () => post('logout'), 'link')}
        </>
      );
    }
    if (at === 'account') {
      if (page === 'name') {
        return (
          <>
            <Text style={s.title}>Change name</Text>
            {input('first')}
            {input('last')}
            {button('Save changes', () => post('profile/name'))}
            {button('Back', open(null), 'link')}
          </>
        );
      }
      if (page) {
        return (
          <>
            <Text style={s.title}>Change {page}</Text>
            {input('replacement')}
            {button('Send verification code', () => post('profile/contact', { type: page }))}
            {button('Back', open(null), 'link')}
          </>
        );
      }
      return (
        <>
          <Text style={s.title}>Hello, {state.first}</Text>
          <Text style={s.intro}>Your account is ready.</Text>
          <View style={s.profileCard}>
            <View style={s.profileRow}><Text style={s.profileLabel}>Name</Text><Text style={s.profileValue}>{state.first} {state.last}</Text></View>
            <View style={s.profileDivider} />
            <View style={s.profileRow}><Text style={s.profileLabel}>Email</Text><Text style={s.profileValue}>{state.email}</Text></View>
            <View style={s.profileDivider} />
            <View style={s.profileRow}><Text style={s.profileLabel}>Mobile</Text><Text style={s.profileValue}>{state.phone}</Text></View>
          </View>
          {button('Change name', open('name'), 'secondary')}
          {button('Change email', open('email'), 'secondary')}
          {button('Change mobile', open('phone'), 'secondary')}
          {button('Sign out', () => post('logout'), 'link')}
        </>
      );
    }
    if (page === 'signup') {
      return (
        <>
          <Text style={s.title}>Create an account</Text>
          <Text style={s.intro}>Use your email to get started.</Text>
          <View style={s.nameRow}>
            <View style={s.nameField}>{input('first')}</View>
            <View style={s.nameField}>{input('last')}</View>
          </View>
          {input('email')}
          {input('password')}
          {input('confirm')}
          <View style={s.ruleBox}><Text style={s.ruleText}>{rule}</Text></View>
          {button('Create account', () => post('signup'))}
          <View style={s.divider}><View style={s.dividerLine} /><Text style={s.dividerText}>or continue with</Text><View style={s.dividerLine} /></View>
          {button('Continue with Google', google, 'secondary', 'google')}
          <View style={s.footRow}>
            <Text style={s.footText}>Already have an account?</Text>
            {button('Sign in', open(null), 'link')}
          </View>
        </>
      );
    }
    if (page === 'forgot') {
      return (
        <>
          <Text style={s.title}>Forgot password?</Text>
          <Text style={s.intro}>Choose where to receive your recovery code.</Text>
          <View style={s.methodRow}>
            {[
              ['email', 'Email'],
              ['sms', 'SMS'],
              ['whatsapp', 'WhatsApp'],
            ].map(([method, label]) => (
              <Pressable
                key={method}
                onPress={() => {
                  setForgotMethod(method);
                  setForm({});
                  setMessage('');
                }}
                style={[s.methodOption, forgotMethod === method && s.methodOptionSelected]}
              >
                <Text style={[s.methodOptionText, forgotMethod === method && s.methodOptionTextSelected]}>
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>
          {input('identifier')}
          {button('Send recovery code', () => post('forgot', { method: forgotMethod }))}
          {button('Back to sign in', open(null), 'link')}
        </>
      );
    }
    return (
      <>
        <Text style={s.title}>Welcome back</Text>
        <Text style={s.intro}>Sign in with your email or mobile number.</Text>
        <View style={s.methodRow}>
          {[
            ['email', 'Email'],
            ['phone', 'Mobile'],
          ].map(([method, label]) => (
            <Pressable
              key={method}
              onPress={() => {
                setLoginMethod(method);
                setForm({});
                setMessage('');
              }}
              style={[s.methodOption, loginMethod === method && s.methodOptionSelected]}
            >
              <Text style={[s.methodOptionText, loginMethod === method && s.methodOptionTextSelected]}>
                {label}
              </Text>
            </Pressable>
          ))}
        </View>
        {input('identifier', {
          label: loginMethod === 'phone' ? 'Mobile number' : 'Email address',
          placeholder: loginMethod === 'phone' ? '10-digit mobile number' : 'you@example.com',
        })}
        {input('password')}
        <Pressable onPress={open('forgot')} style={s.forgot}>
          <Text style={s.forgotText}>Forgot password?</Text>
        </Pressable>
        {button('Login', () => post('login'))}
        <View style={s.divider}><View style={s.dividerLine} /><Text style={s.dividerText}>or continue with</Text><View style={s.dividerLine} /></View>
        {button('Continue with Google', google, 'secondary', 'google')}
        <View style={s.footRow}>
          <Text style={s.footText}>Don't have an account?</Text>
          {button('Create account', open('signup'), 'link')}
        </View>
      </>
    );
  }

  const showSignup = page === 'signup';
  return (
    <View style={s.page}>
      <View style={s.orbOne} />
      <View style={s.orbTwo} />
      <KeyboardAvoidingView
        style={s.keyboard}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={[s.scroll, showSignup && s.scrollTall]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={s.hero}>
            <View style={s.brand}>
              <View style={s.logoShell}>
                <Image source={require('./assets/left-panel-image.png')} style={s.logo} resizeMode="contain" />
              </View>
              <View>
                <Text style={s.brandName}>ZahidxAuth</Text>
                <View style={s.taglineRow}>
                  <View style={s.taglineLine} />
                  <Text style={s.tagline}>Swing Your Way</Text>
                  <View style={s.taglineLine} />
                </View>
              </View>
            </View>

            <View style={s.heroCopy}>
              <View style={s.heroText}>
                <Text style={s.heroTitle}>Welcome Back!</Text>
                <Text style={s.heroSubtitle}>Sign in to continue your journey with us.</Text>
              </View>
              <Image source={require('./assets/login-workspace.png')} style={s.heroArt} resizeMode="contain" />
            </View>
          </View>

          <View style={s.card}>
            <View style={s.cardHighlight} />
            {screen()}
            {busy && state && (
              <View style={s.busyRow} accessibilityLiveRegion="polite">
                <ActivityIndicator size="small" color="#0755C7" />
                <Text style={s.busyLabel}>Please wait…</Text>
              </View>
            )}
            {!!message && (
              <View style={s.messageBox}>
                <Text style={s.messageText}>{message}</Text>
              </View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#EAF2FF', overflow: 'hidden' },
  orbOne: { position: 'absolute', width: 280, height: 280, borderRadius: 140, backgroundColor: '#CFE3FF', top: -190, right: -70, opacity: 0.8 },
  orbTwo: { position: 'absolute', width: 220, height: 220, borderRadius: 110, backgroundColor: '#D7E8FF', bottom: -150, left: -90 },
  keyboard: { flex: 1 },
  scroll: { flexGrow: 1, minHeight: '100%', paddingBottom: 30 },
  scrollTall: { paddingBottom: 36 },
  hero: {
    minHeight: 190,
    paddingHorizontal: 22,
    paddingTop: Platform.OS === 'ios' ? 58 : 30,
    paddingBottom: 54,
    backgroundColor: '#063A9A',
    borderBottomLeftRadius: 34,
    borderBottomRightRadius: 34,
    overflow: 'hidden',
  },
  brand: { flexDirection: 'row', alignItems: 'center', zIndex: 2, marginTop: 8 },
  logoShell: { width: 48, height: 48, marginRight: 11, backgroundColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  logo: { width: 40, height: 40 },
  brandName: { fontFamily: appFont, color: '#FFFFFF', fontSize: typeScale.action, fontWeight: '800', letterSpacing: -0.5 },
  taglineRow: { flexDirection: 'row', alignItems: 'center', marginTop: 3 },
  taglineLine: { width: 13, height: 1, backgroundColor: '#A9CBFF', marginHorizontal: 5 },
  tagline: { fontFamily: appFont, color: '#DCEAFF', fontSize: typeScale.caption, fontWeight: '700', letterSpacing: 0.6 },
  heroCopy: { height: 100, flexDirection: 'row', alignItems: 'center', marginTop: 10 },
  heroText: { flex: 1, zIndex: 2 },
  heroTitle: { fontFamily: appFont, color: '#FFFFFF', fontSize: typeScale.heading, fontWeight: '800', letterSpacing: -0.8 },
  heroSubtitle: { fontFamily: appFont, color: '#DCEAFF', fontSize: typeScale.body, lineHeight: 20, marginTop: 5, maxWidth: 210 },
  heroArt: { width: 155, height: 105, marginLeft: -35, marginRight: -12, opacity: 0.96 },
  card: {
    width: 'auto',
    marginHorizontal: 16,
    marginTop: -38,
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 18,
    borderRadius: 24,
    backgroundColor: 'rgba(252,253,255,.98)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,.9)',
    shadowColor: '#214F91',
    shadowOpacity: 0.18,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 12 },
    elevation: 10,
  },
  cardHighlight: { position: 'absolute', top: 0, left: 24, right: 24, height: 1, backgroundColor: '#FFFFFF', opacity: 0.9 },
  title: { fontFamily: appFont, color: '#0B1534', fontSize: typeScale.heading, lineHeight: 32, fontWeight: '800', letterSpacing: -0.8, marginBottom: 4 },
  intro: { fontFamily: appFont, color: '#61718D', fontSize: typeScale.body, lineHeight: 20, marginBottom: 16 },
  fieldWrap: { marginBottom: 12 },
  nameRow: { flexDirection: 'row', gap: 10 },
  nameField: { flex: 1 },
  fieldLabel: { fontFamily: appFont, color: '#263C62', fontSize: typeScale.caption, fontWeight: '700', marginBottom: 6 },
  inputWrap: { height: 48, borderRadius: 12, borderWidth: 1, borderColor: '#CBD7E8', backgroundColor: '#FFFFFF', justifyContent: 'center', flexDirection: 'row', alignItems: 'center' },
  inputWrapTall: { height: 72 },
  input: { flex: 1, height: '100%', paddingHorizontal: 14, color: '#0B1534', fontFamily: appFont, fontSize: typeScale.action },
  phonePrefix: { height: '100%', flexDirection: 'row', alignItems: 'center', paddingLeft: 13 },
  phonePrefixText: { fontFamily: appFont, color: '#38567D', fontSize: typeScale.action, fontWeight: '700' },
  phonePrefixDivider: { height: 22, width: 1, backgroundColor: '#DCE4F0', marginLeft: 10 },
  phoneInput: { paddingLeft: 10 },
  passwordInput: { paddingRight: 58 },
  eyeButton: { position: 'absolute', right: 8, width: 40, height: 38, alignItems: 'center', justifyContent: 'center' },
  primary: { height: 52, borderRadius: 12, backgroundColor: '#0755C7', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', marginTop: 4, marginBottom: 10, shadowColor: '#0755C7', shadowOpacity: 0.22, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 4 },
  primaryText: { fontFamily: appFont, color: '#FFFFFF', fontSize: typeScale.action, fontWeight: '800' },
  secondary: { minHeight: 46, borderRadius: 11, borderWidth: 1, borderColor: '#CDD9EA', backgroundColor: 'rgba(255,255,255,.82)', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', marginBottom: 9, paddingHorizontal: 12 },
  secondaryText: { fontFamily: appFont, color: '#0B1534', fontSize: typeScale.body, fontWeight: '700' },
  googleIconWrap: { width: 28, height: 24, marginRight: 8, alignItems: 'center', justifyContent: 'center' },
  link: { minHeight: 38, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8, marginVertical: 2 },
  linkText: { fontFamily: appFont, color: '#0755C7', fontSize: typeScale.caption, fontWeight: '700' },
  pressed: { opacity: 0.68, transform: [{ scale: 0.995 }] },
  forgot: { alignSelf: 'flex-end', paddingVertical: 4, marginTop: -4, marginBottom: 10 },
  forgotText: { fontFamily: appFont, color: '#0755C7', fontSize: typeScale.caption, fontWeight: '700' },
  divider: { height: 30, flexDirection: 'row', alignItems: 'center', marginVertical: 2 },
  dividerLine: { flex: 1, height: 1, backgroundColor: '#D5DFEE' },
  dividerText: { fontFamily: appFont, color: '#7C8BA3', fontSize: typeScale.caption, marginHorizontal: 10 },
  footRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  footText: { fontFamily: appFont, color: '#718198', fontSize: typeScale.caption },
  ruleBox: { borderRadius: 9, borderWidth: 1, borderColor: '#DCE5F3', backgroundColor: '#F5F8FD', padding: 9, marginBottom: 10 },
  ruleText: { fontFamily: appFont, color: '#61718D', fontSize: typeScale.caption, lineHeight: 17 },
  methodRow: { flexDirection: 'row', gap: 7, marginBottom: 12 },
  methodOption: { flex: 1, minHeight: 40, borderRadius: 10, borderWidth: 1, borderColor: '#CDD9EA', backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  methodOptionSelected: { borderColor: '#0755C7', backgroundColor: '#EDF4FF' },
  methodOptionText: { fontFamily: appFont, color: '#61718D', fontSize: typeScale.caption, fontWeight: '700' },
  methodOptionTextSelected: { color: '#0755C7' },
  profileCard: { borderRadius: 14, borderWidth: 1, borderColor: '#DCE5F3', backgroundColor: '#FFFFFF', paddingHorizontal: 14, paddingVertical: 10, marginBottom: 12 },
  profileRow: { paddingVertical: 7 },
  profileLabel: { fontFamily: appFont, color: '#8090A8', fontSize: typeScale.caption, marginBottom: 3 },
  profileValue: { fontFamily: appFont, color: '#0B1534', fontSize: typeScale.body, fontWeight: '700' },
  profileDivider: { height: 1, backgroundColor: '#E7EDF6' },
  initialLoading: { minHeight: 190, alignItems: 'center', justifyContent: 'center', paddingVertical: 16 },
  loadingOrb: { width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EDF4FF', marginBottom: 14 },
  loadingTitle: { fontFamily: appFont, color: '#0B1534', fontSize: typeScale.action, fontWeight: '800' },
  loadingSubtitle: { fontFamily: appFont, color: '#718198', fontSize: typeScale.body, marginTop: 6, textAlign: 'center' },
  busyRow: { minHeight: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  busyLabel: { fontFamily: appFont, color: '#61718D', fontSize: typeScale.caption, fontWeight: '600' },
  messageBox: { borderRadius: 10, borderWidth: 1, borderColor: '#F0C5C8', backgroundColor: '#FFF5F5', paddingHorizontal: 11, paddingVertical: 9, marginTop: 6 },
  messageText: { fontFamily: appFont, color: '#9D303A', fontSize: typeScale.caption, lineHeight: 17, textAlign: 'center' },
});
