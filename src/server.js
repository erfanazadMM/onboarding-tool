const express   = require('express')
const cors      = require('cors')
const { v4: uuid } = require('uuid')
const { runOnboardingAgent, getSessionTranscript } = require('./agent/onboardingAgent')
require('dotenv').config()

const app = express()
app.use(cors())
app.use(express.json())

// ── Sample client config — in production this lives in DB per client ──
const DEMO_CONFIG = {
  productName:     'Acme SaaS Platform',
  tone:            'professional and clear',
  escalationEmail: 'support@acme.com',
  escalationName:  'Acme Support Team',
  knowledgeBase: `
    - To connect your data source: go to Settings > Integrations > Add Source
    - API keys are found under Settings > Developer > API Keys
    - Webhooks can be configured at Settings > Notifications > Webhooks
    - User roles: Admin, Editor, Viewer. Set under Team > Members
    - Data syncs every 15 minutes by default. Force sync via Dashboard > Sync Now
    - SSO setup requires a SAML 2.0 provider configured under Security > SSO
  `,
  setupSteps: [
    {
      title: 'Connect Data Source',
      description: 'Add your first data integration under Settings > Integrations',
      keywords: ['data source', 'integration', 'connected', 'syncing']
    },
    {
      title: 'Invite Team Members',
      description: 'Add your team under Team > Members and assign roles',
      keywords: ['invited', 'team member', 'added user', 'role assigned']
    },
    {
      title: 'Configure Notifications',
      description: 'Set up webhooks or email alerts under Settings > Notifications',
      keywords: ['webhook', 'notification', 'alert', 'configured']
    },
    {
      title: 'Generate API Key',
      description: 'Create your first API key under Settings > Developer',
      keywords: ['api key', 'generated', 'token', 'developer']
    },
  ]
}

// ── POST /sessions — start a new onboarding session ─────────────────
app.post('/sessions', (req, res) => {
  const sessionId = uuid()
  res.status(201).json({ sessionId, message: 'Session started. Send messages to /sessions/:id/chat' })
})

// ── POST /sessions/:id/chat — send a message ────────────────────────
app.post('/sessions/:id/chat', async (req, res) => {
  const { message, clientConfig } = req.body
  const config = clientConfig || DEMO_CONFIG

  if (!message?.trim()) {
    return res.status(400).json({ error: 'message is required' })
  }

  try {
    const result = await runOnboardingAgent(req.params.id, message, config)

    // If escalation triggered, attach escalation context
    if (result.escalate) {
      result.escalationContext = {
        contact:     config.escalationEmail,
        contactName: config.escalationName,
        message:     `This session has been flagged for escalation. Reason: ${result.escalateReason}. Please review the transcript.`,
      }
    }

    res.json(result)
  } catch (err) {
    console.error('[server] Chat error:', err)
    res.status(500).json({ error: 'Failed to process message' })
  }
})

// ── GET /sessions/:id/transcript — get full transcript ───────────────
app.get('/sessions/:id/transcript', async (req, res) => {
  const transcript = await getSessionTranscript(req.params.id)
  res.json({ sessionId: req.params.id, transcript, turns: Math.floor(transcript.length / 2) })
})

app.get('/health', (_, res) => res.json({ status: 'ok' }))

const PORT = process.env.PORT || 4002
app.listen(PORT, () => console.log(`[onboarding-agent] Running on port ${PORT}`))
