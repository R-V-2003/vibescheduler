export interface Agent {
  id: string;
  name: string;
  role: string;
  systemInstruction: string;
  avatar: string;
  color: string;
  tools: {
    googleSearch: boolean;
    calculator: boolean;
    weather: boolean;
  };
}

export interface GuardrailSettings {
  toxicityCheck: boolean;
  promptInjectionCheck: boolean;
  piiCheck: boolean;
  strictness: 'low' | 'medium' | 'high';
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface ExecutionStep {
  id: string;
  type: 'guardrail_input' | 'agent_speech' | 'tool_call' | 'tool_response' | 'guardrail_output' | 'error';
  title: string;
  timestamp: string;
  agentId?: string;
  agentName?: string;
  agentColor?: string;
  agentAvatar?: string;
  content: string;
  durationMs: number;
  meta?: {
    searchQueries?: string[];
    sources?: GroundingSource[];
    guardrailResults?: {
      passed: boolean;
      issues: string[];
    };
    toolName?: string;
    toolArgs?: any;
    toolOutput?: string;
  };
}

export interface OrchestrationResult {
  passedInputGuardrail: boolean;
  inputGuardrailIssues: string[];
  steps: ExecutionStep[];
  finalResponse: string;
  metrics: {
    totalTokens: number;
    latencyMs: number;
    simulatedCost: number;
  };
}
