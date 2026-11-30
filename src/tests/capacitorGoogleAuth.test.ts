import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import capacitorConfig from '../../capacitor.config';
import { formatGoogleAuthError } from '../services/firebase';

function runTest(name: string, fn: () => void) {
  try {
    fn();
    console.log(`PASS: ${name}`);
  } catch (err) {
    console.error(`FAIL: ${name}`);
    throw err;
  }
}

console.log('=== Capacitor Android Google Auth Verification Suite ===');

runTest('1. capacitor.config.ts configures com.shariar.arise and FirebaseAuthentication Google provider with skipNativeAuth', () => {
  assert.equal(capacitorConfig.appId, 'com.shariar.arise');
  assert.equal(capacitorConfig.webDir, 'dist');
  const authPlugin = capacitorConfig.plugins?.FirebaseAuthentication;
  assert.ok(authPlugin, 'FirebaseAuthentication plugin config must be defined');
  assert.equal(authPlugin.skipNativeAuth, true, 'skipNativeAuth must be true when signing into Firebase JS SDK via signInWithCredential');
  assert.ok(Array.isArray(authPlugin.providers) && authPlugin.providers.includes('google.com'), 'providers must include google.com');
});

runTest('2. formatGoogleAuthError classifies cancelled sign-in across web and Android native errors', () => {
  const webClosed = formatGoogleAuthError({ code: 'auth/popup-closed-by-user', message: 'Popup closed' });
  assert.equal(webClosed.kind, 'cancelled');
  assert.equal(webClosed.message, 'Google sign-in was cancelled.');

  const androidCancelled = formatGoogleAuthError(new Error('GetCredentialCancellationException: user canceled'));
  assert.equal(androidCancelled.kind, 'cancelled');
  assert.equal(androidCancelled.message, 'Google sign-in was cancelled.');

  const androidCode12501 = formatGoogleAuthError({ code: '12501', message: '12501: SIGN_IN_CANCELLED' });
  assert.equal(androidCode12501.kind, 'cancelled');
});

runTest('3. formatGoogleAuthError classifies network errors clearly', () => {
  const webNet = formatGoogleAuthError({ code: 'auth/network-request-failed', message: 'A network error occurred.' });
  assert.equal(webNet.kind, 'network');
  assert.ok(webNet.message.toLowerCase().includes('internet') || webNet.message.toLowerCase().includes('network'));

  const androidNet = formatGoogleAuthError(new Error('Unable to resolve host "accounts.google.com": No address associated with hostname'));
  assert.equal(androidNet.kind, 'network');

  const androidCode7 = formatGoogleAuthError({ code: '7', message: '7: NETWORK_ERROR' });
  assert.equal(androidCode7.kind, 'network');
});

runTest('4. formatGoogleAuthError classifies failure modes with clear actionable messages', () => {
  const popupBlocked = formatGoogleAuthError({ code: 'auth/popup-blocked', message: 'Popup blocked' });
  assert.equal(popupBlocked.kind, 'failed');
  assert.ok(popupBlocked.message.toLowerCase().includes('popup'));

  const noAccount = formatGoogleAuthError(new Error('NoCredentialException: No credentials available'));
  assert.equal(noAccount.kind, 'failed');
  assert.ok(noAccount.message.toLowerCase().includes('google account'));

  const shaMismatch = formatGoogleAuthError(new Error('10: DEVELOPER_ERROR'));
  assert.equal(shaMismatch.kind, 'failed');
  assert.ok(shaMismatch.message.includes('SHA-1'));

  const generic = formatGoogleAuthError(new Error('Something unexpected happened'));
  assert.equal(generic.kind, 'failed');
  assert.equal(generic.message, 'Google sign-in failed. Please try again.');
});

runTest('5. @capacitor-firebase/authentication is never statically imported at top level (dynamic import inside Capacitor.isNativePlatform() only)', () => {
  const firebaseSrc = fs.readFileSync(path.resolve('src/services/firebase.ts'), 'utf8');
  assert.equal(
    /^\s*import\s+.*['"]@capacitor-firebase\/authentication['"]/m.test(firebaseSrc),
    false,
    'Must not statically import @capacitor-firebase/authentication at top level'
  );
  const dynamicMatches = firebaseSrc.match(/import\(\s*['"]@capacitor-firebase\/authentication['"]\s*\)/g) || [];
  assert.equal(dynamicMatches.length, 2, 'Expected dynamic import in signInWithGoogle and signOutUser');
});

console.log('ALL CAPACITOR GOOGLE AUTH TESTS PASSED.');
process.exit(0);
