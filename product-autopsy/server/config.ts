/** Server configuration, read lazily from environment variables (never exposed to the browser). */
export function getConfig() {
  const list = (v: string | undefined, d: string) =>
    (v ?? d)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  return {
    apiKey: process.env.GEMINI_API_KEY?.trim() ?? '',
    model: process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash',
    fallbackModels: list(process.env.GEMINI_FALLBACK_MODELS, 'gemini-2.5-flash-lite,gemini-3.5-flash-lite'),
    groundingModel: process.env.GEMINI_GROUNDING_MODEL?.trim() || 'gemini-2.5-flash',
    groundingEnabled: (process.env.ENABLE_SEARCH_GROUNDING ?? 'true').toLowerCase() !== 'false',
    rateLimitPer10Min: Number(process.env.RATE_LIMIT_PER_10_MIN ?? 8) || 8,
    userAgent: 'ProductAutopsy/1.0 (open-source portfolio project)',
  };
}

export type Config = ReturnType<typeof getConfig>;
