# WhatsApp Bot for Neuronova AI

A WhatsApp bot that integrates with the Neuronova AI API to provide intelligent responses in WhatsApp groups.

## Features

- 🤖 **AI-Powered Responses**: Integrates with Neuronova AI API
- 📱 **WhatsApp Group Support**: Works in any WhatsApp group
- 🔍 **Smart Mention Detection**: Responds to `@Neuronovai` mentions
- 📊 **Detailed Logging**: Comprehensive logging for debugging
- 🏥 **Health Checks**: Built-in health monitoring
- 🐳 **Docker Ready**: Containerized for easy deployment

## How to Use

1. **Add the bot to a WhatsApp group**
2. **Mention the bot** using any of these keywords (case insensitive):
   - `@Neuronovai [your message]` (or `@neuronovai`, `@NEURONOVAI`, etc.)
   - `@Neuronova [your message]` (or `@neuronova`, `@NEURONOVA`, etc.)
   - `@Kang AI [your message]` (or `@kang ai`, `@KANG AI`, etc.)
   - `@Novai [your message]` (or `@novai`, `@NOVAI`, etc.)
3. **Get AI responses** from the Neuronova API

## Local Development

```bash
# Install dependencies
npm install

# Start the bot
node index.js

# Scan QR code with WhatsApp
```

## Deployment Options

### Option 1: Deploy on Render (Recommended)

#### Using render.yaml (Automatic)
1. **Go to [Render Dashboard](https://dashboard.render.com)**
2. **Create a new Web Service**
3. **Connect your GitHub repository**: `novrian6/neuronovai_wa_proxy`
4. **Render will automatically detect the `render.yaml` configuration**
5. **Deploy!**

#### Manual Setup
1. **Go to [Render Dashboard](https://dashboard.render.com)**
2. **Create a new Web Service**
3. **Connect your GitHub repository**: `novrian6/neuronovai_wa_proxy`
4. **Set the following configuration**:
   - **Environment**: Node
   - **Build Command**: `npm install`
   - **Start Command**: `node index.js`
   - **Health Check Path**: `/`
5. **Add Environment Variables**:
   - `NODE_ENV`: `production`
   - `API_BASE_URL`: `https://neuronova-ai.karyavirtual.com`
   - `API_KEY`: `Nova123$`
6. **Deploy!**

### Option 2: Deploy on Northflank

#### Using Northflank CLI
1. **Install Northflank CLI**:
   ```bash
   npm install -g @northflank/cli
   ```

2. **Login to Northflank**:
   ```bash
   northflank login
   ```

3. **Deploy the application**:
   ```bash
   northflank deploy
   ```

#### Using Northflank Dashboard
1. **Push your code to GitHub**
2. **Go to Northflank Dashboard**
3. **Create a new project**
4. **Connect your GitHub repository**
5. **Use the `northflank.yaml` configuration**

### Environment Variables

Set these in your chosen platform:

- `API_BASE_URL`: Your Neuronova AI API URL (default: https://neuronova-ai.karyavirtual.com)
- `API_KEY`: Your API key (default: Nova123$)
- `NODE_ENV`: Set to `production`

### Important Notes

- **WhatsApp Authentication**: The bot uses local authentication. You'll need to scan the QR code when it first starts.
- **QR Code Access**: After deployment, visit `https://your-app-name.onrender.com/qr` to scan the QR code.
- **Persistence**: WhatsApp sessions are stored in a volume for persistence across restarts.
- **Single Instance**: The bot is configured to run as a single instance to avoid conflicts.
- **Render Free Tier**: Limited to 750 hours/month. Consider upgrading for 24/7 operation.

### Getting QR Code on Render

1. **Deploy your bot to Render**
2. **Wait for the bot to start** (check logs for "Generating QR code...")
3. **Visit your Render URL**: `https://your-app-name.onrender.com/qr`
4. **Scan the QR code** with WhatsApp on your phone
5. **The bot will be ready** once authenticated

**Alternative**: Check the Render logs in the dashboard to see the QR code in the console output.

## API Integration

The bot calls the Neuronova AI API at:
- **Endpoint**: `POST /api/chat/external`
- **Headers**: 
  - `X-API-Key`: Your API key
  - `Content-Type`: `application/json`
- **Body**: 
  ```json
  {
    "message": "user message",
    "user_id": "whatsapp-group-id"
  }
  ```

## Health Check

The bot includes a health check endpoint at `GET /` that returns:
```json
{
  "status": "healthy",
  "service": "WhatsApp Bot",
  "timestamp": "2025-08-03T23:35:35.990Z"
}
```

## Troubleshooting

### QR Code Issues
- Ensure the bot has proper permissions
- Check if WhatsApp Web is accessible
- Try restarting the container

### API Connection Issues
- Verify the API URL is correct
- Check if the API key is valid
- Ensure network connectivity

### Container Issues
- Check container logs: `northflank logs wa-bot`
- Verify resource allocation
- Check health check status

## Support

For issues or questions, check the logs and ensure all environment variables are properly set. 