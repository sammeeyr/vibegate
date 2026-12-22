import crypto from "node:crypto";

export function redactSecret(raw: string): string {
  const trimmed = raw.trim();
  const prefix = trimmed.slice(0, 4);
  const hash = crypto.createHash("sha256").update(trimmed).digest("hex").slice(0, 10);
  return `${prefix}***[sha256:${hash}]`;
}

const SECRET_PATTERNS: Array<{ name: string; regex: RegExp }> = [
  { name: "OpenAI API Key", regex: /sk-[a-zA-Z0-9]{20,}/g },
  { name: "Stripe Secret Key", regex: /sk_live_[a-zA-Z0-9]{16,}/g },
  { name: "AWS Access Key", regex: /AKIA[0-9A-Z]{16}/g },
  { name: "GitHub Token", regex: /ghp_[a-zA-Z0-9]{30,}/g },
  { name: "Supabase Service Role", regex: /eyJ[a-zA-Z0-9_-]{20,}\.[a-zA-Z0-9_-]{20,}\.[a-zA-Z0-9_-]{20,}/g },
];

export function findRedactedSecrets(text: string): Array<{ name: string; redacted: string }> {
  const results: Array<{ name: string; redacted: string }> = [];
  for (const { name, regex } of SECRET_PATTERNS) {
    regex.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(text)) !== null) {
      results.push({ name, redacted: redactSecret(match[0]) });
    }
  }
  return results;
}
