export const apiConfig = {
  endpoints: {
    auth: "/api/auth",
    workspaces: "/api/workspaces",
    documents: "/api/documents",
    tasks: "/api/tasks",
    workflows: "/api/workflows",
    aiChat: "/api/ai/chat",
    aiAssist: "/api/ai/assist",
    billing: "/api/billing",
  },
  rateLimit: {
    aiRequestsPerMinute: 20,
    apiRequestsPerMinute: 60,
  },
  ai: {
    defaultModel: "nexus-reasoner-1",
    availableModels: [
      {
        id: "nexus-reasoner-1",
        name: "Nexus Reasoner",
        provider: "nexus",
        creditCost: 1,
        description: "Fast context-aware workspace copilot",
      },
      {
        id: "gpt-4o-mini",
        name: "GPT-4o Mini",
        provider: "openai",
        creditCost: 2,
        description: "OpenAI balanced reasoning & drafting",
      },
      {
        id: "gemini-2.0-flash",
        name: "Gemini 2.0 Flash",
        provider: "google",
        creditCost: 1,
        description: "Google high-speed multimodal synthesis",
      },
    ],
  },
} as const;
