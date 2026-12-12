const ALLOWED_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);
const ANSI_REGEX = /\u001b\[[0-9;]*[A-Za-z]/g;

export function assertLocalSafeUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error(`[URL_GUARD] URL inválida bloqueada: ${rawUrl}`);
  }
  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new Error(`[URL_GUARD] Protocolo não permitido: ${parsed.protocol}`);
  }
  if (!ALLOWED_HOSTS.has(parsed.hostname)) {
    throw new Error(
      `[URL_GUARD] BLOQUEIO DE SEGURANÇA: destino "${parsed.hostname}" não é ambiente local controlado. Produção é estritamente proibida.`
    );
  }
  return parsed.toString();
}

export function sanitizeEvidenceText(input) {
  return String(input ?? "")
    .replace(ANSI_REGEX, "")
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED_TOKEN]")
    .replace(/(api[_-]?key|secret|password|token)\s*[:=]\s*["']?[^\s"',}]+/gi, "$1=[REDACTED]")
    .replace(/https?:\/\/(?!localhost|127\.0\.0\.1)[^\s"'<>]+/gi, "[REDACTED_EXTERNAL_URL]");
}