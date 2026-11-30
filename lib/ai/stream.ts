import {
  streamText,
  type CompletionMessage,
  type ProviderUsage,
} from "@/lib/ai/providers";

/**
 * Streaming orchestration.
 *
 * Wraps the provider layer with a clean event contract: deltas are yielded as
 * plain text, and the final `ProviderUsage` (model + token count) is returned
 * from the generator. Callers (route handlers) consume deltas for SSE and use
 * the returned usage for credit metering — so credits are only charged for
 * streams that actually complete.
 */

export interface StreamCompletionOptions {
  system: string;
  messages: CompletionMessage[];
  model?: string;
  temperature?: number;
  signal?: AbortSignal;
}

/** Stream a completion; yields text deltas, resolves to usage metadata. */
export async function* streamCompletion(
  options: StreamCompletionOptions,
): AsyncGenerator<string, ProviderUsage, void> {
  return yield* streamText({
    system: options.system,
    messages: options.messages,
    model: options.model,
    temperature: options.temperature,
    signal: options.signal,
  });
}

/** Non-streaming helper: run a completion and collect the full text. */
export async function collectCompletion(
  options: StreamCompletionOptions,
): Promise<{ text: string; usage: ProviderUsage }> {
  let text = "";
  const completion = streamCompletion(options);

  let usage: ProviderUsage = { model: "nexus-mock", tokens: 0, provider: "mock" };
  while (true) {
    const { done, value } = await completion.next();
    if (done) {
      usage = value;
      break;
    }
    text += value;
  }

  return { text, usage };
}
