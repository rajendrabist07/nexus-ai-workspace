/**
 * Centralized, user-facing message strings and error codes.
 * Keeping these in one place makes copy consistent and lets server actions
 * return stable, serializable codes to the client.
 */

export const MESSAGES = {
  // Auth
  auth: {
    signedOut: "You have been signed out.",
    signedIn: "Welcome back!",
    invalidCredentials: "Invalid email or password.",
    emailInUse: "An account with this email already exists.",
    verificationRequired: "Please verify your email to continue.",
  },

  // Workspace
  workspace: {
    notFound: "Workspace not found.",
    notMember: "You are not a member of this workspace.",
    forbidden: "You do not have permission to perform this action.",
    created: "Workspace created.",
    updated: "Workspace updated.",
    deleted: "Workspace deleted.",
    switched: "Switched workspace.",
    invalidSlug: "Workspace slug must be 3–40 lowercase alphanumeric characters.",
    slugTaken: "That workspace slug is already taken.",
  },

  // Members
  member: {
    invited: "Invitation sent.",
    joined: "Member joined the workspace.",
    roleUpdated: "Member role updated.",
    removed: "Member removed.",
    alreadyMember: "That user is already a member.",
    invalidEmail: "Please provide a valid email address.",
  },

  // Documents
  document: {
    created: "Document created.",
    updated: "Document saved.",
    deleted: "Document deleted.",
    notFound: "Document not found.",
    versionSaved: "New version saved.",
    shareEnabled: "Document is now publicly shareable.",
    shareDisabled: "Public sharing disabled.",
  },

  // Tasks & projects
  task: {
    created: "Task created.",
    updated: "Task updated.",
    deleted: "Task deleted.",
    moved: "Task moved.",
    notFound: "Task not found.",
  },
  project: {
    created: "Project created.",
    updated: "Project updated.",
    deleted: "Project deleted.",
    notFound: "Project not found.",
  },

  // AI
  ai: {
    quotaExceeded: "You have reached your AI credit limit for this period.",
    rateLimited: "Too many AI requests. Please slow down and try again.",
    providerUnavailable: "AI provider is unavailable. Using offline mode.",
    streamingStarted: "AI response started.",
  },

  // Workflows
  workflow: {
    created: "Workflow saved.",
    updated: "Workflow updated.",
    deleted: "Workflow deleted.",
    runCompleted: "Workflow run completed.",
    notFound: "Workflow not found.",
  },

  // Billing
  billing: {
    planUpdated: "Subscription plan updated.",
    portalOpened: "Opening billing portal…",
    webhookVerified: "Webhook signature verified.",
    webhookInvalid: "Invalid webhook signature.",
  },

  // Validation / generic
  validation: {
    invalidInput: "Please review the highlighted fields.",
    missingFields: "Some required fields are missing.",
  },
  error: {
    unexpected: "Something went wrong. Please try again.",
    notFound: "The page you are looking for does not exist.",
    server: "Server error. Please try again later.",
  },
} as const;

export const ERROR_CODES = {
  UNAUTHENTICATED: "UNAUTHENTICATED",
  FORBIDDEN: "FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  VALIDATION_ERROR: "VALIDATION_ERROR",
  RATE_LIMITED: "RATE_LIMITED",
  QUOTA_EXCEEDED: "QUOTA_EXCEEDED",
  PROVIDER_ERROR: "PROVIDER_ERROR",
  CONFLICT: "CONFLICT",
  INTERNAL: "INTERNAL",
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

/**
 * Standardized error payload returned by route handlers and server actions.
 * Shape is stable so the client can render consistent errors.
 */
export function apiError(
  code: ErrorCode,
  message: string,
  status = 400,
  details?: unknown,
): { error: { code: ErrorCode; message: string; status: number; details?: unknown } } {
  return {
    error: { code, message, status, details },
  };
}

export function errorStatus(code: ErrorCode): number {
  switch (code) {
    case ERROR_CODES.UNAUTHENTICATED:
      return 401;
    case ERROR_CODES.FORBIDDEN:
      return 403;
    case ERROR_CODES.NOT_FOUND:
      return 404;
    case ERROR_CODES.RATE_LIMITED:
      return 429;
    case ERROR_CODES.QUOTA_EXCEEDED:
      return 429;
    case ERROR_CODES.CONFLICT:
      return 409;
    case ERROR_CODES.PROVIDER_ERROR:
      return 502;
    case ERROR_CODES.INTERNAL:
      return 500;
    default:
      return 400;
  }
}
