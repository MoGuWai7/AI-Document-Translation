/**
 * LLM JSON output repair utility.
 * Gemini occasionally returns syntactically broken JSON (unescaped newlines,
 * bare quotes inside values). This module fixes common defects without
 * altering valid JSON, serving as a fallback when strict JSON.parse fails.
 */

/**
 * Repairs malformed JSON strings commonly produced by LLM output.
 *
 * Fixes unescaped control characters and bare quotes inside string values
 * while preserving structural whitespace outside strings.
 *
 * Quote disambiguation: a `"` followed (after optional whitespace) by
 * `:`, `,`, `}`, `]`, or EOF is treated as a closing quote;
 * anything else is escaped as `\"`.
 */
export function repairJsonString(raw: string): string {
  const out: string[] = [];
  let inString = false;
  let i = 0;

  while (i < raw.length) {
    const ch = raw[i];

    if (inString) {
      // Escaped sequence — pass through verbatim
      if (ch === '\\') {
        out.push(ch);
        i++;
        if (i < raw.length) out.push(raw[i]);
        i++;
        continue;
      }

      // Quote — decide if it closes the string or belongs inside the value
      if (ch === '"') {
        let j = i + 1;
        while (j < raw.length && ' \t\n\r'.includes(raw[j])) j++;
        const next = j < raw.length ? raw[j] : '';

        if (':,}]'.includes(next) || next === '') {
          inString = false;
          out.push(ch);
        } else {
          out.push('\\"');
        }
        i++;
        continue;
      }

      // Control character — must be escaped inside JSON strings
      const code = ch.charCodeAt(0);
      if (code < 0x20) {
        const map: Record<string, string> = { '\n': '\\n', '\r': '\\r', '\t': '\\t' };
        out.push(map[ch] ?? `\\u${code.toString(16).padStart(4, '0')}`);
        i++;
        continue;
      }

      out.push(ch);
    } else {
      if (ch === '"') inString = true;
      out.push(ch);
    }
    i++;
  }

  return out.join('');
}
