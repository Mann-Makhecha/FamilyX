/**
 * Backend integration test script.
 * Exercises the full flow: setup -> login -> create device -> pair -> locate -> location response -> SOS alert
 * 
 * Usage: node test/integration.js
 * Requires: backend running on localhost:3000
 */

const BASE = process.env.BASE_URL || 'http://localhost:3000/api';

const ADMIN_EMAIL = 'admin@familyx.local';
const ADMIN_PASSWORD = 'testpass123';

let token = null;
let deviceId = null;
let pairingCode = null;
let requestId = null;

async function request(method, path, body, authToken) {
  const headers = { 'Content-Type': 'application/json' };
  if (authToken) headers['Authorization'] = `Bearer ${authToken}`;

  const response = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });

  const data = await response.json();
  return { status: response.status, data };
}

function assert(condition, testName, details) {
  if (condition) {
    console.log(`  PASS: ${testName}`);
  } else {
    console.error(`  FAIL: ${testName}`);
    if (details) console.error('        ', JSON.stringify(details));
    process.exitCode = 1;
  }
}

async function run() {
  console.log('=== FamilyX Backend Integration Tests ===\n');

  // 1. Health check
  console.log('1. Health Check');
  let res = await request('GET', '/health');
  assert(res.status === 200 && res.data.status === 'ok', 'Health endpoint returns ok');

  // 2. Admin setup (first-time account creation)
  console.log('\n2. Admin Setup');
  res = await request('POST', '/auth/setup', { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
  assert(res.status === 201 && res.data.token, 'Admin account created with token', res.data);
  token = res.data.token;

  // 2b. Setup again should fail
  res = await request('POST', '/auth/setup', { email: 'another@test.com', password: 'password123' });
  assert(res.status === 403, 'Second setup attempt rejected');

  // 3. Login
  console.log('\n3. Login');
  res = await request('POST', '/auth/login', { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
  assert(res.status === 200 && res.data.token, 'Login returns token', res.data);
  token = res.data.token;

  // 3b. Bad password
  res = await request('POST', '/auth/login', { email: ADMIN_EMAIL, password: 'wrong' });
  assert(res.status === 401, 'Bad password rejected');

  // 4. Create device
  console.log('\n4. Create Device');
  res = await request('POST', '/devices', { name: 'Test Phone', owner_label: "Emma's phone" }, token);
  assert(res.status === 201 && res.data.pairing_code, 'Device created with pairing code', res.data);
  deviceId = res.data.id;
  pairingCode = res.data.pairing_code;
  console.log(`     Device ID: ${deviceId}, Pairing Code: ${pairingCode}`);

  // 4b. List devices
  res = await request('GET', '/devices', null, token);
  assert(res.status === 200 && res.data.devices.length === 1, 'Device list has 1 device');

  // 4c. No auth should fail
  res = await request('GET', '/devices');
  assert(res.status === 401, 'Unauthenticated device list rejected');

  // 5. Pair device (simulates Android app)
  console.log('\n5. Pair Device');
  res = await request('POST', '/devices/pair', {
    pairing_code: pairingCode,
    fcm_token: 'fake_fcm_token_for_testing_12345',
    platform: 'android'
  });
  assert(res.status === 200 && res.data.device_id === deviceId, 'Device paired successfully', res.data);

  // 5b. Double-pair should fail
  res = await request('POST', '/devices/pair', {
    pairing_code: pairingCode,
    fcm_token: 'another_token'
  });
  assert(res.status === 409, 'Double pairing rejected');

  // 6. Request location (admin triggers locate)
  console.log('\n6. Location Request');
  res = await request('POST', `/devices/${deviceId}/locate`, {}, token);
  assert(res.status === 200 && res.data.request_id, 'Location request sent with request_id', res.data);
  requestId = res.data.request_id;
  console.log(`     Request ID: ${requestId}`);

  // 7. Report location (simulates Android app responding)
  console.log('\n7. Location Response');
  res = await request('POST', '/locations', {
    device_id: deviceId,
    request_id: requestId,
    lat: 28.6139,
    lng: 77.2090,
    accuracy: 15.5,
    battery_pct: 72
  });
  assert(res.status === 201, 'Location recorded', res.data);

  // 7b. Check location history
  res = await request('GET', `/devices/${deviceId}/locations`, null, token);
  assert(res.status === 200 && res.data.locations.length === 1, 'Location history has 1 entry');
  const loc = res.data.locations[0];
  assert(loc.lat === 28.6139 && loc.lng === 77.2090, 'Location coordinates match');

  // 8. SOS Alert (simulates Android app)
  console.log('\n8. SOS Alert');
  res = await request('POST', '/alerts', {
    device_id: deviceId,
    type: 'sos',
    message: 'Help! Emergency!',
    lat: 28.6139,
    lng: 77.2090
  });
  assert(res.status === 201, 'SOS alert recorded', res.data);
  const alertId = res.data.id;

  // 8b. Tamper alert
  res = await request('POST', '/alerts', {
    device_id: deviceId,
    type: 'tamper_uninstall_attempt',
    message: 'User attempted to uninstall app'
  });
  assert(res.status === 201, 'Tamper alert recorded');

  // 8c. List unacknowledged alerts (admin)
  res = await request('GET', '/alerts?acknowledged=false', null, token);
  assert(res.status === 200 && res.data.alerts.length === 2, 'Two unacknowledged alerts');

  // 8d. Acknowledge SOS
  res = await request('POST', `/alerts/${alertId}/acknowledge`, {}, token);
  assert(res.status === 200, 'Alert acknowledged');

  // 8e. Check filter
  res = await request('GET', '/alerts?acknowledged=false', null, token);
  assert(res.status === 200 && res.data.alerts.length === 1, 'One unacknowledged alert remaining');

  // 9. Device list should show updated battery and last_seen
  console.log('\n9. Updated Device Info');
  res = await request('GET', '/devices', null, token);
  const dev = res.data.devices[0];
  assert(dev.last_battery_pct === 72, 'Battery level updated to 72%');
  assert(dev.last_seen_at !== null, 'Last seen timestamp populated');

  // 10. Delete device (with password confirmation)
  console.log('\n10. Delete Device');
  res = await request('DELETE', `/devices/${deviceId}`, { password: ADMIN_PASSWORD }, token);
  assert(res.status === 200, 'Device deleted', res.data);

  // 10b. Delete without password fails
  res = await request('POST', '/devices', { name: 'Temp Phone' }, token);
  const tempId = res.data.id;
  res = await request('DELETE', `/devices/${tempId}`, { password: 'wrong' }, token);
  assert(res.status === 401, 'Delete with wrong password rejected');

  // Cleanup temp device
  await request('DELETE', `/devices/${tempId}`, { password: ADMIN_PASSWORD }, token);

  // 11. Logout
  console.log('\n11. Logout');
  res = await request('POST', '/auth/logout');
  assert(res.status === 200, 'Logout acknowledged');

  console.log('\n=== Tests Complete ===');
}

run().catch(err => {
  console.error('Test runner error:', err);
  process.exitCode = 1;
});
