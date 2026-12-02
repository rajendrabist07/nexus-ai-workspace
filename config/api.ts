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
    defaultModel: "gemini-2.5-flash",
    availableModels: [
      {
        id: "gemini-2.5-flash",
        name: "Gemini 2.5 Flash",
        provider: "google",
        creditCost: 1,
        description: "Google flagship fast reasoning & synthesis",
      },
      {
        id: "nexus-reasoner-1",
        name: "Nexus Reasoner",
        provider: "nexus",
        creditCost: 1,
        description: "Auto-routed workspace copilot",
      },
      {
        id: "gpt-4o-mini",
        name: "GPT-4o Mini",
        provider: "openai",
        creditCost: 2,
        description: "OpenAI balanced reasoning & drafting",
      },
    ],
  },
} as const;
