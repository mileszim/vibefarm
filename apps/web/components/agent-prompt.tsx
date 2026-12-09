import { CopyButton } from "./copy-button";

/** A prompt to paste into a coding agent, with a copy button. */
export function AgentPrompt({ prompt, heading = "Give this to your coding agent" }: { prompt: string; heading?: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <p className="mt-0 mb-2 text-sm font-semibold">{heading}</p>
      <p className="mt-0 mb-3 font-mono text-[0.82rem] leading-relaxed break-words text-muted">{prompt}</p>
      <CopyButton text={prompt} label="Copy prompt" />
    </div>
  );
}
