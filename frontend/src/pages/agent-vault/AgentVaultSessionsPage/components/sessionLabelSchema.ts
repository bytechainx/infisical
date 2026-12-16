import { z } from "zod";

export const SESSION_LABEL_MAX_LENGTH = 128;

// Mirrors the API's rule. With the u flag a lone surrogate is its own code point, so \p{Cs} sees it.
export const DISALLOWED_LABEL_CHARS_RE = /[\p{Cc}\p{Cf}\p{Co}\p{Cs}\p{Zl}\p{Zp}]/u;

export const sessionLabelSchema = z
  .string()
  .trim()
  .max(SESSION_LABEL_MAX_LENGTH, `标签最多可包含 ${SESSION_LABEL_MAX_LENGTH} 个字符`)
  .refine(
    (label) => !DISALLOWED_LABEL_CHARS_RE.test(label),
    "标签不能包含换行符、制表符或零宽空格、文本方向标记等不可见字符。"
  );
