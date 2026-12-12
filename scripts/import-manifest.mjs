const BASE = 'https://capelo-fc.vercel.app';

// Login
const loginResp = await fetch(`${BASE}/api/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'admin@capelofc.com', password: 'Admin@2027' }),
});
const cookie = loginResp.headers.get('set-cookie');
console.log('Login:', loginResp.status);

// Import manifest
const importResp = await fetch(`${BASE}/api/admin/import-manifest`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'Cookie': cookie ?? '' },
  body: JSON.stringify({}),
});

const text = await importResp.text();
console.log('Import status:', importResp.status);
try { console.log('Result:', JSON.stringify(JSON.parse(text), null, 2)); } catch { console.log('Result:', text); }
