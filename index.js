// index.js
const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const QRCode = require('qrcode');
const axios = require('axios');
const http = require('http');

// Global variable to store QR code and status
let currentQRCode = null;
let currentQRCodeHTML = null;
let qrCodeTimestamp = null;
let authenticationStatus = 'waiting';
let authenticationMessages = [];
let lastQRGenerationTime = null;
const QR_COOLDOWN_MS = 10000; // 10 seconds cooldown between QR generations

// In-memory user session tracking (per WhatsApp user id)
let userSessions = {}; // { [userId]: { sessionToken, username } }

// Simple HTTP server for health checks and QR code access
const server = http.createServer((req, res) => {
  if (req.url === '/' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ 
      status: 'healthy', 
      service: 'WhatsApp Bot',
      timestamp: new Date().toISOString(),
      whatsapp_status: client.pupPage ? 'connected' : 'disconnected',
      qr_available: currentQRCode !== null,
      qr_timestamp: qrCodeTimestamp
    }));
      } else if (req.url === '/qr' && req.method === 'GET') {
      if (currentQRCode) {
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(`
          <!DOCTYPE html>
          <html>
          <head>
            <title>WhatsApp QR Code</title>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1">
            <style>
              body { font-family: Arial, sans-serif; text-align: center; padding: 20px; }
              .qr-container { margin: 20px auto; max-width: 400px; }
              .qr-code { font-family: monospace; white-space: pre; font-size: 12px; }
              .instructions { background: #f0f0f0; padding: 15px; border-radius: 5px; margin: 20px 0; }
              .status { color: #666; font-size: 14px; }
              .refresh-btn { background: #007bff; color: white; padding: 10px 20px; border: none; border-radius: 5px; cursor: pointer; margin: 10px; }
              .auth-status { background: #e8f5e8; border: 1px solid #4caf50; padding: 15px; border-radius: 5px; margin: 20px 0; }
              .auth-messages { text-align: left; font-family: monospace; font-size: 12px; background: #f9f9f9; padding: 10px; border-radius: 3px; }
              .handshake-steps { background: #e3f2fd; border: 1px solid #2196f3; padding: 15px; border-radius: 5px; margin: 20px 0; }
              .step { margin: 10px 0; padding: 8px; border-radius: 3px; }
              .step.pending { background: #f5f5f5; color: #666; }
              .step.active { background: #fff3e0; color: #f57c00; font-weight: bold; }
              .step.completed { background: #e8f5e8; color: #388e3c; }
              .step.failed { background: #ffebee; color: #d32f2f; }
              .progress-bar { width: 100%; height: 20px; background: #f0f0f0; border-radius: 10px; overflow: hidden; margin: 10px 0; }
              .progress-fill { height: 100%; background: linear-gradient(90deg, #4caf50, #8bc34a); transition: width 0.3s ease; }
              .connection-status { font-size: 18px; font-weight: bold; margin: 15px 0; }
              .status.connected { color: #4caf50; }
              .status.connecting { color: #ff9800; }
              .status.disconnected { color: #f44336; }
            </style>
            <script>
              // Auto-refresh every 3 seconds to check status
              setTimeout(() => location.reload(), 3000);
            </script>
          </head>
          <body>
            <h1>📱 WhatsApp QR Code & Handshake</h1>
            
            <div class="connection-status">
              ${authenticationStatus === 'authenticated' ? 
                '<span class="status connected">🟢 CONNECTED</span>' :
                authenticationStatus === 'authenticating' || authenticationStatus === 'loading' ?
                '<span class="status connecting">🟡 CONNECTING...</span>' :
                '<span class="status disconnected">🔴 DISCONNECTED</span>'
              }
            </div>
            
            <div class="handshake-steps">
              <h3>🔄 Authentication Steps</h3>
              <div class="step ${authenticationStatus === 'waiting' || authenticationStatus === 'qr_available' ? 'active' : 'completed'}">
                1️⃣ QR Code Generated - ${authenticationStatus === 'waiting' || authenticationStatus === 'qr_available' ? '⏳ Waiting for scan...' : '✅ Complete'}
              </div>
              <div class="step ${authenticationStatus === 'authenticating' ? 'active' : authenticationStatus === 'authenticated' ? 'completed' : 'pending'}">
                2️⃣ QR Code Scanned - ${authenticationStatus === 'authenticating' ? '⏳ Processing...' : authenticationStatus === 'authenticated' ? '✅ Complete' : '⏳ Pending'}
              </div>
              <div class="step ${authenticationStatus === 'loading' ? 'active' : authenticationStatus === 'authenticated' ? 'completed' : 'pending'}">
                3️⃣ WhatsApp Loading - ${authenticationStatus === 'loading' ? '⏳ Loading...' : authenticationStatus === 'authenticated' ? '✅ Complete' : '⏳ Pending'}
              </div>
              <div class="step ${authenticationStatus === 'authenticated' ? 'completed' : 'pending'}">
                4️⃣ Bot Ready - ${authenticationStatus === 'authenticated' ? '✅ Complete' : '⏳ Pending'}
              </div>
              
              <div class="progress-bar">
                <div class="progress-fill" style="width: ${
                  authenticationStatus === 'waiting' || authenticationStatus === 'qr_available' ? '25%' :
                  authenticationStatus === 'authenticating' ? '50%' :
                  authenticationStatus === 'loading' ? '75%' :
                  authenticationStatus === 'authenticated' ? '100%' : '0%'
                }"></div>
              </div>
            </div>
            
            <div class="instructions">
              <p><strong>Instructions:</strong></p>
              <ol style="text-align: left;">
                <li>Open WhatsApp on your phone</li>
                <li>Go to Settings > Linked Devices</li>
                <li>Tap "Link a Device"</li>
                <li>Scan the QR code below</li>
              </ol>
            </div>
            
            <div class="qr-container">
              ${currentQRCodeHTML ? 
                `<img src="${currentQRCodeHTML}" alt="WhatsApp QR Code" style="max-width: 300px; border: 1px solid #ccc; border-radius: 5px;">` :
                `<div class="qr-code">${currentQRCode}</div>`
              }
            </div>
            
            <div class="status">
              <p>QR Code generated at: ${qrCodeTimestamp}</p>
              <p>Status: ${authenticationStatus}</p>
              <p>If QR code doesn't work, refresh this page or check the logs.</p>
            </div>
            
            <div class="auth-messages">
              <h4>📋 Recent Activity:</h4>
              ${authenticationMessages.slice(-5).map(msg => `<div>${msg}</div>`).join('')}
            </div>
            
            <button class="refresh-btn" onclick="location.reload()">🔄 Refresh Page</button>
          </body>
          </html>
        `);
      } else if (authenticationStatus === 'authenticated') {
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(`
          <!DOCTYPE html>
          <html>
          <head>
            <title>WhatsApp Bot - Authenticated</title>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1">
            <style>
              body { font-family: Arial, sans-serif; text-align: center; padding: 20px; }
              .auth-status { background: #e8f5e8; border: 1px solid #4caf50; padding: 20px; border-radius: 5px; margin: 20px 0; }
              .auth-messages { text-align: left; font-family: monospace; font-size: 12px; background: #f9f9f9; padding: 15px; border-radius: 3px; margin: 20px 0; }
              .success-icon { font-size: 48px; margin: 20px 0; }
              .handshake-steps { background: #e3f2fd; border: 1px solid #2196f3; padding: 15px; border-radius: 5px; margin: 20px 0; }
              .step { margin: 10px 0; padding: 8px; border-radius: 3px; }
              .step.completed { background: #e8f5e8; color: #388e3c; }
              .progress-bar { width: 100%; height: 20px; background: #f0f0f0; border-radius: 10px; overflow: hidden; margin: 10px 0; }
              .progress-fill { height: 100%; background: linear-gradient(90deg, #4caf50, #8bc34a); transition: width 0.3s ease; }
              .connection-status { font-size: 18px; font-weight: bold; margin: 15px 0; }
              .status.connected { color: #4caf50; }
            </style>
          </head>
          <body>
            <div class="success-icon">✅</div>
            <h1>🎉 WhatsApp Bot Successfully Authenticated!</h1>
            
            <div class="connection-status">
              <span class="status connected">🟢 CONNECTED</span>
            </div>
            
            <div class="handshake-steps">
              <h3>🔄 Authentication Steps - COMPLETED</h3>
              <div class="step completed">1️⃣ QR Code Generated - ✅ Complete</div>
              <div class="step completed">2️⃣ QR Code Scanned - ✅ Complete</div>
              <div class="step completed">3️⃣ WhatsApp Loading - ✅ Complete</div>
              <div class="step completed">4️⃣ Bot Ready - ✅ Complete</div>
              
              <div class="progress-bar">
                <div class="progress-fill" style="width: 100%"></div>
              </div>
            </div>
            
            <div class="auth-status">
              <h2>📱 Bot Status: Ready</h2>
              <p><strong>Your WhatsApp bot is now active and ready to use!</strong></p>
              <p>You can now add the bot to WhatsApp groups and mention it with any of these keywords (case insensitive):</p>
              <ul style="text-align: left; margin: 10px 0;">
                <li><code>@Neuronovai</code> (or any case variation)</li>
                <li><code>@Neuronova</code> (or any case variation)</li>
                <li><code>@Kang AI</code> (or any case variation)</li>
                <li><code>@Novai</code> (or any case variation)</li>
              </ul>
            </div>
            <div class="auth-messages">
              <h3>📋 Authentication Log:</h3>
              ${authenticationMessages.map(msg => `<div>${msg}</div>`).join('')}
            </div>
            <p><small>This page will auto-refresh every 5 seconds to show current status.</small></p>
          </body>
          </html>
        `);
      } else {
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(`
          <!DOCTYPE html>
          <html>
          <head>
            <title>WhatsApp QR Code - Waiting</title>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1">
            <style>
              body { font-family: Arial, sans-serif; text-align: center; padding: 20px; }
              .waiting { background: #fff3cd; border: 1px solid #ffeaa7; padding: 20px; border-radius: 5px; margin: 20px 0; }
              .refresh-btn { background: #007bff; color: white; padding: 10px 20px; border: none; border-radius: 5px; cursor: pointer; margin: 10px; }
            </style>
            <script>
              // Auto-refresh every 10 seconds
              setTimeout(() => location.reload(), 10000);
            </script>
          </head>
          <body>
            <h1>⏳ Waiting for QR Code</h1>
            <div class="waiting">
              <p><strong>Status:</strong> WhatsApp bot is starting up...</p>
              <p>The QR code will appear here once the bot is ready.</p>
              <p>This page will auto-refresh every 10 seconds.</p>
            </div>
            <button class="refresh-btn" onclick="location.reload()">🔄 Refresh Now</button>
            <p><small>If this takes too long, check the Render logs for any errors.</small></p>
          </body>
          </html>
        `);
      }
  } else {
    res.writeHead(404);
    res.end('Not Found');
  }
});

// Determine base URL based on environment
const isCloud = process.env.NODE_ENV === 'production' || process.env.RAILWAY_ENVIRONMENT || process.env.RENDER;
const BASE_URL = isCloud ? 'https://neuronovaiwaproxynode-production.up.railway.app' : 'http://localhost:3000';

server.listen(3000, () => {
  console.log('🏥 Health check server running on port 3000');
  console.log('📱 QR code available at: /qr');
  console.log(`🌐 Service URL: ${BASE_URL}`);
  console.log(`📊 Health check: ${BASE_URL}/`);
});

// API configuration
const API_BASE_URL = process.env.API_BASE_URL || 'https://neuronova-ai.karyavirtual.com';
const API_KEY = process.env.API_KEY || 'Nova123$';

// Function to call the external API
async function callExternalAPI(message, userId) {
  try {
    console.log(`🚀 Making API call to: ${API_BASE_URL}/api/chat/external`);
    console.log(`📤 Request payload:`, { message, user_id: userId });
    
    const response = await axios.post(`${API_BASE_URL}/api/chat/external`, {
      message: message,
      user_id: userId
    }, {
      headers: {
        'X-API-Key': API_KEY,
        'Content-Type': 'application/json'
      }
    });
    
    console.log(`✅ API call successful! Status: ${response.status}`);
    return response.data;
  } catch (error) {
    console.error('❌ Error calling external API:', error.message);
    console.error('❌ Error details:', error.response?.data || 'No response data');
    return { error: 'Failed to get response from API' };
  }
}

// Clear old sessions to prevent "cannot link new device" error
const fs = require('fs');
const path = require('path');

// Function to clear old session data
function clearOldSessions() {
  try {
    const sessionPath = path.join(__dirname, '.wwebjs_auth');
    if (fs.existsSync(sessionPath)) {
      console.log('🧹 Clearing old session data to prevent connection issues...');
      fs.rmSync(sessionPath, { recursive: true, force: true });
      console.log('✅ Old session data cleared');
    }
  } catch (error) {
    console.log('⚠️ Could not clear session data:', error.message);
  }
}

// Clear sessions before starting
clearOldSessions();

const client = new Client({
  authStrategy: new LocalAuth({
    clientId: 'neuronovai-bot',
    dataPath: path.join(__dirname, '.wwebjs_auth')
  }),
  puppeteer: {
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--disable-web-security',
      '--disable-features=VizDisplayCompositor',
      '--no-first-run',
      '--no-zygote',
      '--disable-extensions',
      '--disable-background-timer-throttling',
      '--disable-backgrounding-occluded-windows',
      '--disable-renderer-backgrounding',
      '--disable-field-trial-config',
      '--disable-ipc-flooding-protection',
      '--disable-hang-monitor',
      '--disable-popup-blocking',
      '--disable-prompt-on-repost',
      '--disable-sync',
      '--force-color-profile=srgb',
      '--metrics-recording-only',
      '--password-store=basic',
      '--use-mock-keychain',
      '--hide-scrollbars',
      '--mute-audio',
      '--disable-blink-features=AutomationControlled',
      '--disable-background-networking',
      '--disable-component-extensions-with-background-pages',
      '--disable-default-apps',
      '--disable-client-side-phishing-detection',
      '--disable-breakpad',
      '--disable-sync',
      '--enable-automation',
      '--enable-blink-features=IdleDetection',
      '--export-tagged-pdf',
      '--about:blank',
      '--remote-debugging-port=0',
      '--allow-pre-commit-input',
      '--disable-gpu-compositing',
      '--lang=en-US',
      '--num-raster-threads=2',
      '--enable-zero-copy',
      '--enable-gpu-memory-buffer-compositor-resources',
      '--enable-main-frame-before-activation',
      '--renderer-client-id=4',
      '--shared-files',
      '--enable-features=NetworkServiceInProcess2',
      '--disable-features=AcceptCHFrame,AvoidUnnecessaryBeforeUnloadCheckSync,BackForwardCache,PaintHolding,Translate',
      '--memory-pressure-off',
      '--max_old_space_size=128',
      '--disable-background-networking',
      '--disable-default-apps',
      '--disable-extensions',
      '--disable-sync',
      '--disable-translate',
      '--hide-scrollbars',
      '--mute-audio',
      '--no-first-run',
      '--safebrowsing-disable-auto-update',
      '--disable-component-update',
      '--disable-domain-reliability',
      '--disable-features=TranslateUI',
      '--disable-ipc-flooding-protection',
      '--disable-background-timer-throttling',
      '--disable-backgrounding-occluded-windows',
      '--disable-renderer-backgrounding',
      '--disable-features=AudioServiceOutOfProcess',
      '--disable-features=VizDisplayCompositor',
      '--disable-gpu-sandbox',
      '--disable-software-rasterizer'
    ],
    executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
    timeout: 120000, // Increased timeout to 2 minutes
    protocolTimeout: 120000,
    ignoreDefaultArgs: ['--disable-extensions'],
    ignoreHTTPSErrors: true
  }
});

client.on('qr', async (qr) => {
  const now = Date.now();
  
  // Check if we're in cooldown period
  if (lastQRGenerationTime && (now - lastQRGenerationTime) < QR_COOLDOWN_MS) {
    console.log('⏳ QR generation skipped - cooldown period active');
    console.log(`⏰ Next QR generation allowed in ${Math.ceil((QR_COOLDOWN_MS - (now - lastQRGenerationTime)) / 1000)} seconds`);
    return;
  }
  
  console.log('🔄 Generating QR code...');
  console.log('📊 QR code length:', qr.length);
  console.log('🔍 QR generation reason: Authentication required');
  console.log('⏰ Previous QR timestamp:', qrCodeTimestamp);
  console.log('💡 If you see "cannot link new device", wait 2-3 minutes before scanning');
  
  // Update last generation time
  lastQRGenerationTime = now;
  
  // Update status
  authenticationStatus = 'qr_available';
  authenticationMessages = [];
  
  // Store QR code for web access
  currentQRCode = qr;
  qrCodeTimestamp = new Date().toISOString();
  
  // Generate HTML QR code
  try {
    currentQRCodeHTML = await QRCode.toDataURL(qr, {
      width: 300,
      margin: 2,
      color: {
        dark: '#000000',
        light: '#FFFFFF'
      }
    });
    console.log('✅ HTML QR code generated successfully');
  } catch (error) {
    console.error('❌ Failed to generate HTML QR code:', error.message);
    currentQRCodeHTML = null;
  }
  
  // Display in terminal
  qrcode.generate(qr, { small: true });
  
  console.log('📲 Scan QR dengan WhatsApp di HP Anda');
  console.log('💡 Jika QR tidak muncul, coba restart aplikasi');
  console.log(`🌐 QR code also available at: ${BASE_URL}/qr`);
  console.log('⏰ QR generated at:', qrCodeTimestamp);
});

client.on('ready', () => {
  console.log('✅ Neuronovai bot siap digunakan');
  console.log('📱 WhatsApp Web successfully authenticated');
  console.log('🤖 Bot is ready to receive and respond to messages');
  
  // Update status
  authenticationStatus = 'authenticated';
  authenticationMessages = [
    '✅ Neuronovai bot siap digunakan',
    '📱 WhatsApp Web successfully authenticated',
    '🤖 Bot is ready to receive and respond to messages',
    '🧹 QR code cleared from memory'
  ];
  
  // Clear QR code when authenticated
  currentQRCode = null;
  currentQRCodeHTML = null;
  qrCodeTimestamp = null;
  
  console.log('🧹 QR code cleared from memory');
});

client.on('loading_screen', (percent, message) => {
  console.log('🔄 Loading:', percent, '%', message);
});

client.on('authenticated', () => {
  console.log('🔐 WhatsApp Web authenticated successfully');
  
  // Update status
  authenticationStatus = 'authenticating';
  authenticationMessages.push('🔐 WhatsApp Web authenticated successfully');
});

client.on('auth_failure', (msg) => {
  console.log('❌ Authentication failed:', msg);
  console.log('🔧 This might be due to:');
  console.log('   - WhatsApp app was closed during scanning');
  console.log('   - Network connectivity issues');
  console.log('   - Multiple device limit reached');
  console.log('   - "Cannot link new device" error (wait 2-3 minutes)');
  
  // Update status
  authenticationStatus = 'failed';
  authenticationMessages.push(`❌ Authentication failed: ${msg}`);
  
  // Clear session data on auth failure
  currentQRCode = null;
  currentQRCodeHTML = null;
  qrCodeTimestamp = null;
  
  console.log('💡 Solution: Wait 2-3 minutes and try again');
});

client.on('disconnected', (reason) => {
  console.log('🔌 WhatsApp Web disconnected:', reason);
  
  if (reason === 'LOGOUT') {
    console.log('🚪 LOGOUT detected - clearing session data');
    console.log('⚠️ This might be due to "cannot link new device" error');
    console.log('💡 Solution: Wait 2-3 minutes before trying again');
    
    // Clear session data
    currentQRCode = null;
    currentQRCodeHTML = null;
    qrCodeTimestamp = null;
    authenticationStatus = 'waiting';
    
    // Clear old sessions to prevent future issues
    setTimeout(() => {
      clearOldSessions();
    }, 5000);
    
  } else if (reason === 'NAVIGATION') {
    console.log('📡 Navigation disconnection - keeping session data');
  } else {
    console.log('📡 Other disconnection - keeping session data');
  }
});

client.on('loading_screen', (percent, message) => {
  console.log(`🔄 Loading WhatsApp Web: ${percent}% - ${message}`);
  
  // Update status during loading
  authenticationStatus = 'loading';
  authenticationMessages.push(`🔄 Loading: ${percent}% ${message}`);
  
  // Keep only last 10 messages
  if (authenticationMessages.length > 10) {
    authenticationMessages = authenticationMessages.slice(-10);
  }
});

client.on('message', async (message) => {
  // Log ALL incoming messages (both private and group)
  const isGroupMessage = message.from.endsWith('@g.us');
  const messageType = isGroupMessage ? '📩 GROUP' : '💬 PRIVATE';
  const timestamp = new Date().toLocaleString('id-ID');
  
  console.log(`\n${messageType} MESSAGE RECEIVED [${timestamp}]`);
  console.log(`👤 From: ${message.from}`);
  console.log(`📝 Message: ${message.body}`);
  console.log(`📊 Message Type: ${message.type || 'text'}`);
  console.log(`🆔 Message ID: ${message.id._serialized}`);
  
  if (isGroupMessage) {
    console.log(`🏷️  Group: ${message.from}`);
    console.log(`🔍 Mentioned IDs: ${JSON.stringify(message.mentionedIds)}`);
    console.log(`🤖 Bot ID: ${client.info?.wid?._serialized || 'Not available yet'}`);
    
    // Handle direct commands
    if (message.body === '!halo') {
      console.log('✅ Command detected: !halo');
      await message.reply('Halo dari Neuronovai bot WhatsApp 🤖');
      return;
    }

    // Handle mentions - multiple detection methods (case insensitive)
    const messageLower = message.body.toLowerCase();
    
    // Extract the actual message content (remove all bot mentions - case insensitive)
    let messageContent = message.body.replace(/@\d+/g, '');
    messageContent = messageContent.replace(/@neuronovai/gi, '');
    
    const isMentioned = message.mentionedIds.includes(client.info.wid._serialized) || 
                        messageLower.includes('@neuronovai') ||
                        messageLower.includes('@neuronova') ||
                        messageLower.includes('@kang ai') ||
                        messageLower.includes('@novai');
    
    if (isMentioned) {
      console.log('✅ Bot mention detected!');
      console.log(`🔍 Mention detection methods:`);
      console.log(`   - Mentioned IDs match: ${message.mentionedIds.includes(client.info.wid._serialized)}`);
      console.log(`   - Text contains @neuronovai: ${messageLower.includes('@neuronovai')}`);
      console.log(`   - Text contains @neuronova: ${messageLower.includes('@neuronova')}`);
      console.log(`   - Text contains @kang ai: ${messageLower.includes('@kang ai')}`);
      console.log(`   - Text contains @novai: ${messageLower.includes('@novai')}`);
      messageContent = messageContent.replace(/@neuronova/gi, '');
      messageContent = messageContent.replace(/@kang ai/gi, '');
      messageContent = messageContent.replace(/@novai/gi, '');
      messageContent = messageContent.trim();
      console.log(`📝 Extracted message content: "${messageContent}"`);
      
      // Check for login/logout/status commands
      const commandParts = messageContent.trim().split(/\s+/);
      if (commandParts[0].toLowerCase() === 'login' && commandParts.length === 3) {
        // LOGIN COMMAND
        const username = commandParts[1];
        const password = commandParts[2];
        try {
          const loginResp = await axios.post(
            `${API_BASE_URL}/api/auth/login`,
            { username, password },
            { headers: { 'X-API-Key': API_KEY, 'Content-Type': 'application/json' } }
          );
          if (loginResp.data && loginResp.data.status === 'success') {
            const sessionToken = loginResp.data.data.session_token;
            userSessions[message.from] = { sessionToken, username: loginResp.data.data.user.username };
            await message.reply(`✅ Login berhasil sebagai @${loginResp.data.data.user.username}`);
          } else {
            await message.reply(`❌ Login gagal: ${loginResp.data.error || 'Unknown error'}`);
          }
        } catch (err) {
          let errorMsg = err.response?.data?.error || err.message || 'Unknown error';
          await message.reply(`❌ Login gagal: ${errorMsg}`);
        }
        return;
      } else if (commandParts[0].toLowerCase() === 'logout' && commandParts.length === 1) {
        // LOGOUT COMMAND
        const sessionInfo = userSessions[message.from];
        if (!sessionInfo || !sessionInfo.sessionToken) {
          await message.reply('⚠️ Anda belum login.');
          return;
        }
        try {
          const logoutResp = await axios.post(
            `${API_BASE_URL}/api/auth/logout`,
            {},
            { headers: { 'X-API-Key': API_KEY, 'X-Session-Token': sessionInfo.sessionToken } }
          );
          if (logoutResp.data && logoutResp.data.status === 'success') {
            delete userSessions[message.from];
            await message.reply('✅ Logout berhasil.');
          } else {
            await message.reply(`❌ Logout gagal: ${logoutResp.data.error || 'Unknown error'}`);
          }
        } catch (err) {
          let errorMsg = err.response?.data?.error || err.message || 'Unknown error';
          await message.reply(`❌ Logout gagal: ${errorMsg}`);
        }
        return;
      } else if (commandParts[0].toLowerCase() === 'login' && commandParts[1]?.toLowerCase() === 'status') {
        // LOGIN STATUS COMMAND
        const sessionInfo = userSessions[message.from];
        if (!sessionInfo || !sessionInfo.sessionToken) {
          await message.reply('🔒 Anda belum login.');
          return;
        }
        try {
          const statusResp = await axios.get(
            `${API_BASE_URL}/api/auth/status`,
            { headers: { 'X-API-Key': API_KEY, 'X-Session-Token': sessionInfo.sessionToken } }
          );
          if (statusResp.data && statusResp.data.status === 'success') {
            const loggedIn = statusResp.data.data.logged_in;
            if (loggedIn) {
              const username = statusResp.data.data.user.username;
              await message.reply(`✅ Status: Login sebagai @${username}`);
            } else {
              await message.reply('🔒 Anda belum login.');
            }
          } else {
            await message.reply('❌ Gagal memeriksa status login.');
          }
        } catch (err) {
          let errorMsg = err.response?.data?.error || err.message || 'Unknown error';
          await message.reply(`❌ Gagal memeriksa status login: ${errorMsg}`);
        }
        return;
      }

      // Check for self-introduction requests (in any language)
      const introKeywords = [
        'perkenalkan diri', 'perkenalkan', 'introduce yourself', 'who are you', 'siapa kamu',
        'kenalkan diri', 'kenalkan', 'tell me about yourself', 'what are you',
        'perkenalkan dirimu', 'kenalkan dirimu', 'introduce', 'introduction',
        'presentasi', 'presentation', 'tentang kamu', 'about you'
      ];
      
      const contentLower = messageContent.toLowerCase();
      const isIntroRequest = introKeywords.some(keyword => contentLower.includes(keyword));
      
      if (isIntroRequest) {
        console.log('🤖 Self-introduction request detected!');
        const introResponse = `Halo! Saya adalah NeuronovAI, asisten AI yang dikembangkan oleh Nova Novriansyah. Saya dapat membantu Anda dengan berbagai pertanyaan dan tugas. Silakan ajukan pertanyaan atau minta bantuan apa saja! 😊`;
        
        try {
          await message.reply(introResponse);
          console.log('✅ Self-introduction response sent successfully');
        } catch (error) {
          console.error('❌ Failed to send self-introduction response:', error);
        }
        return;
      }
      
      if (messageContent) {
        console.log(`🤖 Neuronovai processing message: ${messageContent}`);
        console.log(`🌐 Calling API: ${API_BASE_URL}/api/chat/external`);
        
        // Call external API
        const apiResponse = await callExternalAPI(messageContent, message.from);
        console.log(`📡 API Response received:`, JSON.stringify(apiResponse, null, 2));
        
        if (apiResponse.error) {
          console.log('❌ API Error:', apiResponse.error);
          await message.reply('❌ Maaf, terjadi kesalahan saat memproses pesan Anda.');
        } else {
          // Extract the bot message from the API response
          const responseText = apiResponse.data?.bot_message || apiResponse.response || apiResponse.message || JSON.stringify(apiResponse);
          console.log(`💬 Sending response: ${responseText}`);
          await message.reply(responseText);
          console.log('✅ Response sent successfully!');
        }
      } else {
        console.log('⚠️ Empty message content after mention');
        await message.reply('Ada yang panggil Neuronovai? 👀 Silakan tulis pesan Anda.');
      }
    } else {
      console.log('❌ Bot not mentioned in this message');
    }
  } else {
    // Handle private messages
    console.log('💬 Private message received - Bot only responds in groups');
    console.log('💡 To use the bot, add it to a WhatsApp group and mention it');
  }
  
  console.log('─'.repeat(50)); // Separator line
});

// Memory management
let memoryCheckInterval;

function startMemoryMonitoring() {
  memoryCheckInterval = setInterval(() => {
    const memUsage = process.memoryUsage();
    const memUsageMB = {
      rss: Math.round(memUsage.rss / 1024 / 1024),
      heapUsed: Math.round(memUsage.heapUsed / 1024 / 1024),
      heapTotal: Math.round(memUsage.heapTotal / 1024 / 1024)
    };
    
    console.log(`💾 Memory usage: RSS=${memUsageMB.rss}MB, Heap=${memUsageMB.heapUsed}MB/${memUsageMB.heapTotal}MB`);
    
    // Force garbage collection if memory usage is high
    if (memUsageMB.heapUsed > 200) {
      console.log('🧹 Forcing garbage collection...');
      if (global.gc) {
        global.gc();
      }
    }
  }, 30000); // Check every 30 seconds
}

// Retry mechanism for WhatsApp initialization
let retryCount = 0;
const maxRetries = 5;
const retryDelay = 10000; // 10 seconds

function initializeWhatsApp() {
  console.log(`🔄 Attempting to initialize WhatsApp client (attempt ${retryCount + 1}/${maxRetries})`);
  
  // Reset status for new attempt
  authenticationStatus = 'initializing';
  authenticationMessages = [];
  
  // Add connection timeout
  const connectionTimeout = setTimeout(() => {
    console.log('⏰ Connection timeout - taking too long to connect');
    console.log('💡 This might be due to "cannot link new device" error');
    console.log('🔄 Restarting connection attempt...');
    
    // Clear old sessions and retry
    clearOldSessions();
    client.destroy();
    
    setTimeout(() => {
      if (retryCount < maxRetries) {
        retryCount++;
        initializeWhatsApp();
      }
    }, 10000);
  }, 120000); // 2 minutes timeout
  
  client.initialize().then(() => {
    clearTimeout(connectionTimeout);
    console.log('✅ WhatsApp client initialized successfully');
    // Start memory monitoring after successful initialization
    startMemoryMonitoring();
  }).catch(err => {
    clearTimeout(connectionTimeout);
    retryCount++;
    console.error(`❌ Failed to initialize WhatsApp client (attempt ${retryCount}/${maxRetries}):`, err.message);
    console.error('📋 Error details:', err);
    
    // Add error message to authentication log
    authenticationMessages.push(`❌ Attempt ${retryCount} failed: ${err.message}`);
    
    if (retryCount < maxRetries) {
      console.log(`⏳ Retrying in ${retryDelay/1000} seconds...`);
      console.log('💡 If you see "cannot link new device", wait 2-3 minutes before retry');
      setTimeout(initializeWhatsApp, retryDelay);
    } else {
      console.error('❌ Max retries reached. WhatsApp initialization failed.');
      console.log('🔧 This might be due to:');
      console.log('   - "Cannot link new device" error (wait 2-3 minutes)');
      console.log('   - Puppeteer/Chromium issues in the container environment');
      console.log('   - Network connectivity problems');
      console.log('🏥 HTTP server will continue running for health checks');
      console.log('📱 WhatsApp functionality will be unavailable until the issue is resolved');
      
      // Update health check to show WhatsApp status
      authenticationStatus = 'failed';
      currentQRCode = null;
      qrCodeTimestamp = null;
    }
  });
}

// Start initialization with retry mechanism
initializeWhatsApp();
