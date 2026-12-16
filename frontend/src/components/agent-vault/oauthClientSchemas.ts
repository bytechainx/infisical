import { z } from "zod";

// The client ID and secret go to the provider as typed, unlike the credential fields that take `{{KEY}}`.
export const OAUTH_CLIENT_VARIABLES_MESSAGE = "Variables aren't supported here. Paste the value.";

// RFC 6749's VSCHAR, which the API requires, so a pasted smart quote is caught here rather than as a 422.
const OAUTH_CLIENT_CHARS_RE = /^[\x20-\x7e]*$/;
const OAUTH_CLIENT_CHARS_MESSAGE = "Use printable ASCII characters without line breaks or accents.";

// Shared with the Authorize card, which checks them before it opens the sign-in window.
export const oauthClientIdSchema = z
  .string()
  .trim()
  .max(2048, "客户端 ID 最多可包含 2048 个字符。")
  .regex(OAUTH_CLIENT_CHARS_RE, OAUTH_CLIENT_CHARS_MESSAGE)
  .refine((value) => !value.includes("{{"), OAUTH_CLIENT_VARIABLES_MESSAGE);

export const oauthClientSecretSchema = z
  .string()
  .max(4096, "客户端密钥最多可包含 4096 个字符。")
  .regex(OAUTH_CLIENT_CHARS_RE, OAUTH_CLIENT_CHARS_MESSAGE)
  .refine((value) => !value.includes("{{"), OAUTH_CLIENT_VARIABLES_MESSAGE);
