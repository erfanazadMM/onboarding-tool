const OpenAI = require('openai')
const { redis } = require('../lib/redis')

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })

const ESCALATION_TRIGGERS = [
  'speak to a human', 'talk to someone', 'real person',
  'not helpful', 'escalate', 'manager', "don't understand"
]

const CONFIDENCE_FALLBACK_PHRASES = [
  "i'm not sure", "i don't know", "i cannot", "outside my scope",
  "let me connect you", "you may want to check with"
]

/**
 * Build the system prompt from client config
 */
function buildSystemPrompt(config) {
  const steps = config.setupSteps
    .map((s, i) => `${i + 1}. ${s.title}: ${s.description}`)
    .join('\n')

  return `You are an onboarding assistant for ${config.productName}.
Your job is to help new clients get set up and answer their questions clearly and confidently.

Tone: ${config.tone || 'professional and friendly'}
Escalation contact: ${config.escalationEmail} (${config.escalationName})

Setup steps you are guiding the client through:
${steps}

Knowledge base:
${config.knowledgeBase}

Rules:
- Stay focused on ${config.productName} — do not answer unrelated questions
- Be concise and specific
- If you cannot answer confidently, say so and offer to escalate
- Track which setup steps have been completed based on the conversation
- Never make up features or functionality that isn't in the knowledge base
- If the client seems frustrated or stuck, proactively offer escalation`
}

/**
 * Detect if escalation should be triggered
 */
function shouldEscalate(userMessage, assistantReply) {
  const msgLower  = userMessage.toLowerCase()
  const replyLower = assistantReply.toLowerCase()

  const userTriggered  = ESCALATION_TRIGGERS.some(t => msgLower.includes(t))
  const agentUncertain = CONFIDENCE_FALLBACK_PHRASES.some(p => replyLower.includes(p))

  return { escalate: userTriggered || agentUncertain, reason: userTriggered ? 'user_requested' : 'agent_uncertain' }
}

/**
 * Detect completed setup steps from conversation
 */
function detectCompletedSteps(history, setupSteps) {
  const fullTranscript = history.map(m => m.content).join(' ').toLowerCase()
  return setupSteps
    .filter(step => step.keywords.some(kw => fullTranscript.includes(kw.toLowerCase())))
    .map(step => step.title)
}

/**
 * Main agent — handles one turn of conversation
 */
async function runOnboardingAgent(sessionId, userMessage, config) {
  // Load conversation history from Redis
  const historyKey = `session:${sessionId}:history`
  const raw        = await redis.get(historyKey)
  const history    = raw ? JSON.parse(raw) : []

  history.push({ role: 'user', content: userMessage })

  // Call LLM with full history
  const response = await openai.chat.completions.create({
    model: 'gpt-4o',
    messages: [
      { role: 'system', content: buildSystemPrompt(config) },
      ...history,
    ],
    temperature: 0.3,
    max_tokens:  500,
  })

  const assistantReply = response.choices[0].message.content
  history.push({ role: 'assistant', content: assistantReply })

  // Persist updated history (TTL: 24h)
  await redis.setex(historyKey, 86400, JSON.stringify(history))

  // Check for escalation
  const { escalate, reason } = shouldEscalate(userMessage, assistantReply)

  // Track completed steps
  const completedSteps = detectCompletedSteps(history, config.setupSteps)

  return {
    sessionId,
    reply: assistantReply,
    escalate,
    escalateReason: escalate ? reason : null,
    completedSteps,
    turnCount: Math.floor(history.length / 2),
  }
}

/**
 * Get full session transcript
 */
async function getSessionTranscript(sessionId) {
  const raw = await redis.get(`session:${sessionId}:history`)
  return raw ? JSON.parse(raw) : []
}

module.exports = { runOnboardingAgent, getSessionTranscript }
