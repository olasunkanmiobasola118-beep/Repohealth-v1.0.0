import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isPrivateOrReservedIp,
  isSafeRepoRelativePath,
  isValidBranchName,
  validateExternalHttpsUrl,
} from './url-guard';

test('isPrivateOrReservedIp blocks loopback, RFC1918, metadata, and IPv6 local addresses', () => {
  assert.equal(isPrivateOrReservedIp('127.0.0.1'), true);
  assert.equal(isPrivateOrReservedIp('169.254.169.254'), true);
  assert.equal(isPrivateOrReservedIp('10.0.4.12'), true);
  assert.equal(isPrivateOrReservedIp('172.16.0.1'), true);
  assert.equal(isPrivateOrReservedIp('192.168.1.1'), true);
  assert.equal(isPrivateOrReservedIp('100.64.0.5'), true);
  assert.equal(isPrivateOrReservedIp('0.0.0.0'), true);
  assert.equal(isPrivateOrReservedIp('::1'), true);
  assert.equal(isPrivateOrReservedIp('fe80::1'), true);
  assert.equal(isPrivateOrReservedIp('::ffff:127.0.0.1'), true);

  assert.equal(isPrivateOrReservedIp('8.8.8.8'), false);
  assert.equal(isPrivateOrReservedIp('140.82.121.4'), false);
});

test('validateExternalHttpsUrl rejects HTTP, localhost, credentials, and metadata IPs', () => {
  assert.throws(() => validateExternalHttpsUrl('http://api.deepseek.com/v1'), /HTTPS/);
  assert.throws(() => validateExternalHttpsUrl('http://169.254.169.254/latest/meta-data/'), /HTTPS/);
  assert.throws(() => validateExternalHttpsUrl('https://169.254.169.254/latest/meta-data/'), /private|metadata/i);
  assert.throws(() => validateExternalHttpsUrl('https://127.0.0.1:8080/v1'), /private|loopback/i);
  assert.throws(() => validateExternalHttpsUrl('https://localhost/v1'), /localhost/i);
  assert.throws(() => validateExternalHttpsUrl('https://metadata.google.internal/computeMetadata/v1/'), /localhost|internal/i);
  assert.throws(() => validateExternalHttpsUrl('https://user:pass@api.deepseek.com/v1'), /credentials/i);

  const valid = validateExternalHttpsUrl('https://api.deepseek.com/v1');
  assert.equal(valid.hostname, 'api.deepseek.com');
});

test('isSafeRepoRelativePath and isValidBranchName reject traversal and control payloads', () => {
  assert.equal(isSafeRepoRelativePath('src/server/routes.ts'), true);
  assert.equal(isSafeRepoRelativePath('../../etc/passwd'), false);
  assert.equal(isSafeRepoRelativePath('/etc/passwd'), false);
  assert.equal(isSafeRepoRelativePath('src\\bad.ts'), false);

  assert.equal(isValidBranchName('main'), true);
  assert.equal(isValidBranchName('feature/fix-auth-1'), true);
  assert.equal(isValidBranchName('../evil'), false);
  assert.equal(isValidBranchName('main?foo=bar'), false);
});
