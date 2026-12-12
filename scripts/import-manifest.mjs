const BASE = 'https://capelo-fc.vercel.app';

// Login
const loginResp = await fetch(`${BASE}/api/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'admin@capelofc.com', password: 'Admin@2027' }),
});
const cookie = loginResp.headers.get('set-cookie');
const loginData = await loginResp.json();
console.log('Login:', loginResp.status, loginData?.user?.role ?? 'no role');

if (loginResp.status !== 200) {
  console.log('Login failed:', JSON.stringify(loginData));
  process.exit(1);
}

// Import manifest
console.log('Importing...');
const importResp = await fetch(`${BASE}/api/admin/import-manifest`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'Cookie': cookie ?? '' },
  body: JSON.stringify({}),
});

const text = await importResp.text();
console.log('Import status:', importResp.status);
try { console.log('Result:', JSON.stringify(JSON.parse(text), null, 2)); } 
catch { console.log('Result:', text.substring(0, 500)); }
