/**
 * AI engine barrel.
 *
 * `lib/ai` is the single integration point for the LLM layer: provider
 * selection, streaming, prompts, RAG context, and usage metering.
 */

export * from "@/lib/ai/providers";
export * from "@/lib/ai/stream";
export * from "@/lib/ai/prompts";
export * from "@/lib/ai/rag";
export * from "@/lib/ai/usage";
