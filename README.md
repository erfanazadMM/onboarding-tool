# Forward Deployed Onboarding Tool

A configurable AI agent that onboards new enterprise clients onto a SaaS product. Answers platform questions, walks through setup steps, and escalates gracefully to a human when it hits something outside its scope.

Designed for forward-deployed engineers who need to hand off a working onboarding flow to a new client without being present for every session.

## How It Works

1. Configure the agent with your product's knowledge base (docs, FAQs, setup steps)
2. Client interacts via a clean chat interface embedded in your product or sent as a standalone link
3. Agent answers questions, walks through setup, and tracks progress
4. When confidence drops or the client asks something outside scope → escalates to a human with full context
5. Session transcripts are stored and searchable

## Features
- Configurable per-client: product name, tone, escalation contact, custom KB
- Multi-turn conversation with memory within session
- Escalation with full session context attached
- Progress tracking — knows what setup steps have been completed
- React embeddable widget + standalone hosted page

## Stack
- **Frontend**: React + Tailwind
- **Backend**: Node.js + Express
- **LLM**: OpenAI GPT-4o with system prompt injection
- **Session store**: Redis
- **DB**: PostgreSQL

## Getting Started

```bash
git clone https://github.com/erfanazad/onboarding-agent
cd onboarding-agent
npm install
cp .env.example .env
npm run dev
```

## Environment Variables
```
OPENAI_API_KEY=
REDIS_URL=redis://localhost:6379
DATABASE_URL=postgresql://localhost:5432/onboarding
PORT=4002
```
