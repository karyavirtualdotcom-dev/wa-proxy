// index.js
const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const axios = require('axios');
const http = require('http');

// Simple HTTP server for health checks
const server = http.createServer((req, res) => {
  if (req.url === '/' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ 
      status: 'healthy', 
      service: 'WhatsApp Bot',
      timestamp: new Date().toISOString()
    }));
  } else {
    res.writeHead(404);
    res.end('Not Found');
  }
});

server.listen(3000, () => {
  console.log('🏥 Health check server running on port 3000');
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

const client = new Client({
  authStrategy: new LocalAuth(),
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
      '--single-process',
      '--disable-extensions'
    ],
    executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined
  }
});

client.on('qr', (qr) => {
  console.log('🔄 Generating QR code...');
  qrcode.generate(qr, { small: true });
  console.log('📲 Scan QR dengan WhatsApp di HP Anda');
  console.log('💡 Jika QR tidak muncul, coba restart aplikasi');
});

client.on('ready', () => {
  console.log('✅ Neuronovai bot siap digunakan');
});

client.on('loading_screen', (percent, message) => {
  console.log('🔄 Loading:', percent, '%', message);
});

client.on('authenticated', () => {
  console.log('🔐 WhatsApp Web authenticated successfully');
});

client.on('auth_failure', (msg) => {
  console.log('❌ Authentication failed:', msg);
});

client.on('message', async (message) => {
  if (message.from.endsWith('@g.us')) {
    console.log(`📩 Pesan dari grup: ${message.body}`);
    console.log(`👤 From: ${message.from}`);
    console.log(`🔍 Mentioned IDs: ${JSON.stringify(message.mentionedIds)}`);
    console.log(`🤖 Bot ID: ${client.info?.wid?._serialized || 'Not available yet'}`);

    // Handle direct commands
    if (message.body === '!halo') {
      console.log('✅ Command detected: !halo');
      await message.reply('Halo dari Neuronovai bot WhatsApp 🤖');
      return;
    }

    // Handle mentions - multiple detection methods
    const isMentioned = message.mentionedIds.includes(client.info.wid._serialized) || 
                        message.body.toLowerCase().includes('@neuronovai') ||
                        message.body.toLowerCase().includes('@neuronova');
    
    if (isMentioned) {
      console.log('✅ Bot mention detected!');
      console.log(`🔍 Mention detection methods:`);
      console.log(`   - Mentioned IDs match: ${message.mentionedIds.includes(client.info.wid._serialized)}`);
      console.log(`   - Text contains @neuronovai: ${message.body.toLowerCase().includes('@neuronovai')}`);
      console.log(`   - Text contains @neuronova: ${message.body.toLowerCase().includes('@neuronova')}`);
      
      // Extract the actual message content (remove bot mention)
      const messageContent = message.body.replace(/@\d+/g, '').replace(/@neuronovai/gi, '').replace(/@neuronova/gi, '').trim();
      console.log(`📝 Extracted message content: "${messageContent}"`);
      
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
  }
});

client.initialize();
