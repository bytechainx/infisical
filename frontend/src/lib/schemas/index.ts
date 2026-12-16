import { z } from "zod";

export * from "./slugSchema";

export const GenericResourceNameSchema = z
  .string()
  .trim()
  .min(1, { message: "名称至少需要 1 个字符" })
  .max(64, { message: "名称不能超过 64 个字符" })
  .regex(
    /^[a-zA-Z0-9\-_\s]+$/,
    "名称只能包含字母、数字、连字符、下划线和空格"
  );

export const BaseSecretNameSchema = z.string().trim().min(1);

export const SecretNameSchema = BaseSecretNameSchema.refine(
  (el) => !el.includes(" "),
  "Secret name cannot contain spaces."
).refine((el) => !el.includes(":"), "Secret name cannot contain colon.");

export const safeJWTSchema = z
  .string()
  .trim()
  .min(1, { message: "必须填写令牌" })
  .regex(
    /^[a-zA-Z0-9._-]+$/,
    "令牌包含无效字符，仅允许字母、数字、点号、连字符和下划线。"
  );
