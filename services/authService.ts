import {
  RecaptchaVerifier,
  signInWithPhoneNumber,
  onAuthStateChanged,
  signOut,
  ConfirmationResult,
  User,
} from 'firebase/auth';
import { getAuthInstance, isFirebaseConfigured } from './firebaseClient';

export { isFirebaseConfigured };

let recaptchaVerifier: RecaptchaVerifier | null = null;

// Firebase requires an invisible reCAPTCHA bound to a real DOM element before it will
// send an SMS — this must exist in the page before calling sendOtp().
// A brand-new verifier on a brand-new element for every attempt. Reusing the same
// element after a failure (or after the login screen re-mounts) makes Google throw
// "reCAPTCHA has already been rendered in this element".
function freshRecaptcha(containerId: string): RecaptchaVerifier | null {
  const auth = getAuthInstance();
  if (!auth) return null;
  resetRecaptcha();
  const host = document.getElementById(containerId);
  if (!host) throw new Error('RECAPTCHA_CONTAINER_MISSING');
  host.innerHTML = '';
  const el = document.createElement('div');
  host.appendChild(el);
  recaptchaVerifier = new RecaptchaVerifier(auth, el, { size: 'invisible' });
  return recaptchaVerifier;
}

// Normalizes a 10-digit Indian mobile number into E.164 format Firebase requires.
export function toE164Indian(rawNumber: string): string {
  const digits = rawNumber.replace(/\D/g, '');
  if (digits.startsWith('91') && digits.length === 12) return `+${digits}`;
  if (digits.length === 10) return `+91${digits}`;
  return `+${digits}`;
}

// A used or failed reCAPTCHA token cannot be reused, so throw the verifier away
// after every failure — otherwise every retry after the first one fails too.
export function resetRecaptcha(): void {
  if (recaptchaVerifier) {
    try { recaptchaVerifier.clear(); } catch { /* already cleared */ }
    recaptchaVerifier = null;
  }
}

export async function sendOtp(phoneNumber: string, recaptchaContainerId: string): Promise<ConfirmationResult> {
  const auth = getAuthInstance();
  if (!auth) throw new Error('FIREBASE_NOT_CONFIGURED');

  const verifier = freshRecaptcha(recaptchaContainerId);
  if (!verifier) throw new Error('FIREBASE_NOT_CONFIGURED');

  try {
    return await signInWithPhoneNumber(auth, toE164Indian(phoneNumber), verifier);
  } catch (err) {
    resetRecaptcha();
    throw err;
  }
}

// Turns a Firebase Auth error into a message a farmer (and the developer) can act on.
// The raw code is also logged to the browser console for debugging.
export function describeAuthError(err: unknown, odia: boolean): string {
  const code = (err as { code?: string })?.code || (err as Error)?.message || 'unknown';
  console.error('[auth] OTP error:', code, err);
  const m: Record<string, [string, string]> = {
    'auth/unauthorized-domain': [
      'This website is not authorized for login. (Admin: add this domain in Firebase → Authentication → Settings → Authorized domains.)',
      'ଏହି ୱେବସାଇଟ୍ ଲଗଇନ୍ ପାଇଁ ଅନୁମୋଦିତ ନୁହେଁ। (Admin: Firebase ରେ Authorized domains ରେ ଏହି ଡୋମେନ୍ ଯୋଡନ୍ତୁ।)',
    ],
    'auth/operation-not-allowed': [
      'SMS login is blocked for this number. (Admin: real SMS needs the Firebase Blaze plan and India allowed in SMS region policy; on the free plan use a test number from Sign-in method → Phone → Phone numbers for testing.)',
      'ଏହି ନମ୍ବରକୁ SMS ପଠାଯାଇପାରିବ ନାହିଁ। (Admin: ପ୍ରକୃତ SMS ପାଇଁ Blaze plan ଦରକାର; ମାଗଣା plan ରେ Firebase ର test number ବ୍ୟବହାର କରନ୍ତୁ।)',
    ],
    'auth/billing-not-enabled': [
      'SMS sending is not enabled. (Admin: upgrade the Firebase project to the Blaze plan.)',
      'SMS ପଠାଇବା ଚାଲୁ ନାହିଁ। (Admin: Firebase ପ୍ରୋଜେକ୍ଟକୁ Blaze plan କୁ ଅପଗ୍ରେଡ୍ କରନ୍ତୁ।)',
    ],
    'auth/quota-exceeded': [
      'Daily SMS limit reached. Please try again later.',
      'ଆଜିର SMS ସୀମା ଶେଷ। ପରେ ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।',
    ],
    'auth/too-many-requests': [
      'Too many attempts from this device. Please wait a while and try again.',
      'ଅଧିକ ଚେଷ୍ଟା ହୋଇଛି। କିଛି ସମୟ ପରେ ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।',
    ],
    'auth/invalid-phone-number': [
      'Please enter a valid 10-digit mobile number.',
      'ଦୟାକରି ଏକ ସଠିକ୍ 10-ଅଙ୍କ ମୋବାଇଲ୍ ନମ୍ବର ଦିଅନ୍ତୁ।',
    ],
    'auth/invalid-app-credential': [
      'Security check failed. Please refresh the page and try again.',
      'ସୁରକ୍ଷା ଯାଞ୍ଚ ବିଫଳ। ପେଜ୍ ରିଫ୍ରେସ୍ କରି ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।',
    ],
    'auth/captcha-check-failed': [
      'Security check failed. Please refresh the page and try again.',
      'ସୁରକ୍ଷା ଯାଞ୍ଚ ବିଫଳ। ପେଜ୍ ରିଫ୍ରେସ୍ କରି ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।',
    ],
    'auth/invalid-verification-code': [
      'Wrong OTP. Please check the code and try again.',
      'ଭୁଲ୍ OTP। କୋଡ୍ ଯାଞ୍ଚ କରି ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।',
    ],
    'auth/code-expired': [
      'This OTP has expired. Please request a new one.',
      'OTP ର ସମୟ ଶେଷ। ନୂଆ OTP ମାଗନ୍ତୁ।',
    ],
    'auth/invalid-credential': [
      'Wrong email or password.',
      'ଭୁଲ୍ ଇମେଲ୍ କିମ୍ବା ପାସୱାର୍ଡ।',
    ],
    'auth/wrong-password': [
      'Wrong email or password.',
      'ଭୁଲ୍ ଇମେଲ୍ କିମ୍ବା ପାସୱାର୍ଡ।',
    ],
    'auth/user-not-found': [
      'No account found with this email. (Admin: add it in Firebase → Authentication → Users.)',
      'ଏହି ଇମେଲ୍ ରେ କୌଣସି ଆକାଉଣ୍ଟ୍ ନାହିଁ।',
    ],
    'auth/invalid-email': [
      'Please enter a valid email address.',
      'ଦୟାକରି ଏକ ସଠିକ୍ ଇମେଲ୍ ଦିଅନ୍ତୁ।',
    ],
    'auth/user-disabled': [
      'This account has been disabled.',
      'ଏହି ଆକାଉଣ୍ଟ୍ ବନ୍ଦ କରାଯାଇଛି।',
    ],
    'permission-denied': [
      'Signed in, but the officer record could not be read. (Admin: check the officers document ID equals the user UID, and publish firestore.rules.)',
      'ଲଗଇନ୍ ହେଲା, କିନ୍ତୁ ଅଫିସର୍ ରେକର୍ଡ ପଢ଼ିହେଲା ନାହିଁ।',
    ],
    'auth/network-request-failed': [
      'No internet connection. Please check your network and try again.',
      'ଇଣ୍ଟରନେଟ୍ ସଂଯୋଗ ନାହିଁ। ନେଟୱର୍କ ଯାଞ୍ଚ କରି ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।',
    ],
  };
  const hit = m[code];
  if (hit) return odia ? hit[1] : hit[0];
  return odia
    ? `କିଛି ତ୍ରୁଟି ହେଲା। ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ। (${code})`
    : `Something went wrong. Please try again. (${code})`;
}

export async function verifyOtp(confirmation: ConfirmationResult, code: string): Promise<User> {
  const result = await confirmation.confirm(code);
  return result.user;
}

export function logout(): Promise<void> {
  const auth = getAuthInstance();
  if (!auth) return Promise.resolve();
  return signOut(auth);
}

export function subscribeToAuthChanges(callback: (user: User | null) => void): () => void {
  const auth = getAuthInstance();
  if (!auth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth, callback);
}

// A privacy-friendly display label — last 4 digits only, e.g. "Farmer •••• 4821".
export function maskedPhoneLabel(phoneNumber: string | null): string {
  if (!phoneNumber) return 'Farmer';
  const last4 = phoneNumber.slice(-4);
  return `Farmer •••• ${last4}`;
}
