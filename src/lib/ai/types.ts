// What any AI company must be able to do for us.
export interface AiProvider {
  transcribe(audio: Uint8Array, type: string, keyterms: string[]): Promise<string>;
  askForJson(system: string, user: string, schemaName: string, schema: Record<string, unknown>): Promise<string>;
  askAboutPhoto(prompt: string, photo: Uint8Array, type: string): Promise<string>;
  speak(text: string, language: "hi" | "en"): Promise<{ bytes: Uint8Array; type: string }>;
}
