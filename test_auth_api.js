// test_auth_api.js
const axios = require('axios');

const API_BASE_URL = 'https://neuronova-ai.karyavirtual.com'; // Ganti jika pakai server lokal
const API_KEY = 'Nova123$'; // Ganti dengan API key Anda
const USERNAME = 'novrian';
const PASSWORD = 'password';

async function testLoginLogoutStatus() {
  try {
    // 1. LOGIN
    const loginResp = await axios.post(
      `${API_BASE_URL}/api/auth/login`,
      { username: USERNAME, password: PASSWORD },
      { headers: { 'X-API-Key': API_KEY, 'Content-Type': 'application/json' } }
    );
    console.log('LOGIN RESPONSE:', loginResp.data);
    if (!loginResp.data.data?.session_token) {
      throw new Error('Session token not found in login response');
    }
    const sessionToken = loginResp.data.data.session_token;

    // 2. STATUS
    const statusResp = await axios.get(
      `${API_BASE_URL}/api/auth/status`,
      { headers: { 'X-API-Key': API_KEY, 'X-Session-Token': sessionToken } }
    );
    console.log('STATUS RESPONSE:', statusResp.data);

    // 3. LOGOUT
    const logoutResp = await axios.post(
      `${API_BASE_URL}/api/auth/logout`,
      {},
      { headers: { 'X-API-Key': API_KEY, 'X-Session-Token': sessionToken } }
    );
    console.log('LOGOUT RESPONSE:', logoutResp.data);
  } catch (err) {
    if (err.response) {
      console.error('API ERROR:', err.response.data);
    } else {
      console.error('ERROR:', err.message);
    }
  }
}

testLoginLogoutStatus();
