import ZAI from 'z-ai-web-dev-sdk'
import { writeFileSync, mkdirSync, existsSync } from 'fs'
import { join } from 'path'

let zaiInstance: Awaited<ReturnType<typeof ZAI.create>> | null = null

/**
 * The z-ai-web-dev-sdk reads config from a .z-ai-config file on disk,
 * but on Vercel (serverless) that file doesn't exist. We work around this
 * by writing the config from environment variables at runtime before
 * the SDK tries to read it.
 *
 * Required env vars (set these in Vercel dashboard):
 *   ZAI_BASE_URL  - e.g. http://172.25.136.193:8080/v1
 *   ZAI_API_KEY   - e.g. Z.ai
 *   ZAI_CHAT_ID   - (optional) chat session ID
 *   ZAI_TOKEN     - (optional) JWT token
 *   ZAI_USER_ID   - (optional) user ID
 */
function ensureConfigFile() {
  const baseUrl = process.env.ZAI_BASE_URL
  const apiKey = process.env.ZAI_API_KEY

  // If env vars are set, write a config file so the SDK can find it
  if (baseUrl && apiKey) {
    const configPath = join(process.cwd(), '.z-ai-config')
    if (!existsSync(configPath)) {
      const config = {
        baseUrl,
        apiKey,
        chatId: process.env.ZAI_CHAT_ID || '',
        token: process.env.ZAI_TOKEN || '',
        userId: process.env.ZAI_USER_ID || '',
      }
      writeFileSync(configPath, JSON.stringify(config), 'utf-8')
    }
  }
}

export async function getZAI() {
  if (!zaiInstance) {
    ensureConfigFile()
    zaiInstance = await ZAI.create()
  }
  return zaiInstance
}
