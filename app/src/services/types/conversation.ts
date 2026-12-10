export interface Conversation {
  [key: string]: unknown
  id: string
  agentId: string
  agentName: string
  userId: string
  userName?: string
  status: 'active' | 'completed' | 'error' | 'failed'
  turnCount: number
  totalTokens?: number
  totalCost?: number
  totalDuration?: number
  satisfaction?: 'positive' | 'negative' | number | null
  startedAt: string
  endedAt?: string
}

export interface ConversationDetail extends Conversation {
  turns: ConversationTurn[]
  annotation?: ConversationAnnotation
}

export interface ConversationTurn {
  [key: string]: unknown
  id: string
  conversationId?: string
  tokenCount?: number
  role: 'user' | 'assistant'
  content: string
  timestamp: string
  trace?: TurnTrace
}

export interface TurnTrace {
  steps: TraceStep[]
  inputTokens: number
  outputTokens: number
  totalDuration: number
  model: string
}

export interface TraceStep {
  [key: string]: unknown
  id?: string
  turnId?: string
  type: 'receive' | 'retrieval' | 'tool_call' | 'prompt_build' | 'llm_call' | 'response' | string
  name: string
  duration: number
  detail?: Record<string, unknown>
}

export interface ConversationAnnotation {
  rating: number
  tags: string[]
  notes: string
  annotatedBy: string
  annotatedAt: string
}
