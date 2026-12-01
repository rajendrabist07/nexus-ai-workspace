export const MESSAGES = {
  AUTH: {
    UNAUTHORIZED: "Authentication required. Please sign in to continue.",
    FORBIDDEN: "You do not have permission to perform this action.",
    INVALID_CREDENTIALS: "Invalid email or password.",
  },
  WORKSPACE: {
    NOT_FOUND: "Workspace not found or access denied.",
    CREATED: "Workspace created successfully.",
    UPDATED: "Workspace updated successfully.",
    SLUG_TAKEN: "This workspace slug is already in use.",
  },
  AI: {
    QUOTA_EXCEEDED:
      "Monthly AI credit quota reached. Upgrade your plan in Team & Billing to continue.",
    RATE_LIMITED: "Too many AI requests. Please wait a moment and try again.",
  },
  GENERIC: {
    VALIDATION_FAILED: "Please check your input and try again.",
    SERVER_ERROR: "An unexpected error occurred. Please try again.",
  },
} as const;
