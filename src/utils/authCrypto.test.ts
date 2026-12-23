import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateAuthCode,
  generateSessionToken,
  hashAuthCode,
  hashPin,
  hashSessionToken,
  isManualSessionToken,
  isValidAuthCodeFormat,
  isValidPinFormat,
  verifyAuthCode,
  verifyPin,
} from './authCrypto.ts';

test('PIN format validation accepts only 4 digits', () => {
  assert.equal(isValidPinFormat('1234'), true);
  assert.equal(isValidPinFormat('0000'), true);
  assert.equal(isValidPinFormat('123'), false);
  assert.equal(isValidPinFormat('12345'), false);
  assert.equal(isValidPinFormat('12a4'), false);
  assert.equal(isValidPinFormat(''), false);
});

test('scrypt PIN hashing verifies correct PIN and rejects wrong PIN', async () => {
  const hash = await hashPin('4829');
  assert.ok(hash.startsWith('scrypt$'));
  assert.ok(!hash.includes('4829'));
  assert.equal(await verifyPin('4829', hash), true);
  assert.equal(await verifyPin('4820', hash), false);
  assert.equal(await verifyPin('9999', hash), false);
  assert.equal(await verifyPin('12', hash), false);
});

test('auth code generation and HMAC verification work and bind to email', () => {
  const code = generateAuthCode();
  assert.equal(isValidAuthCodeFormat(code), true);
  assert.equal(isValidAuthCodeFormat('12345'), false);

  const hash = hashAuthCode('Tailor@Example.com', code);
  assert.ok(hash.startsWith('hmac$'));
  assert.ok(!hash.includes(code));
  assert.equal(verifyAuthCode('tailor@example.com', code, hash), true);
  assert.equal(verifyAuthCode('other@example.com', code, hash), false);
  assert.equal(verifyAuthCode('tailor@example.com', '000000', hash), code === '000000');
});

test('manual session tokens are recognizable and hashed consistently', () => {
  const token = generateSessionToken();
  assert.equal(isManualSessionToken(token), true);
  assert.equal(isManualSessionToken('eyJhbGciOiJSUzI1NiJ9.fake'), false);
  const h1 = hashSessionToken(token);
  const h2 = hashSessionToken(token);
  assert.equal(h1, h2);
  assert.equal(h1.length, 64);
  assert.notEqual(h1, token);
});
