export async function getApiKey(requiresPaidModel = false): Promise<string> {
  if (requiresPaidModel) {
    if (window.aistudio && window.aistudio.hasSelectedApiKey) {
      const hasKey = await window.aistudio.hasSelectedApiKey();
      if (!hasKey) {
        await window.aistudio.openSelectKey();
      }
    }
    // For paid models, the platform injects it into process.env.API_KEY
    return process.env.API_KEY || process.env.GEMINI_API_KEY || '';
  }
  
  // For free models, use GEMINI_API_KEY
  return process.env.GEMINI_API_KEY || '';
}
