import { AnyZodObject, z } from "zod";

import { SecretSyncInitialSyncBehavior } from "@app/hooks/api/secretSyncs/enums";
import { slugSchema } from "@app/lib/schemas";

// The API refuses a key schema containing "/" while folder structure is preserved. The two are set
// on different steps, so destinations that offer the option check the pair on the Key Schema field.
export const refinePreserveFolderStructure = (
  options: { keySchema?: string; preserveFolderStructure?: boolean },
  ctx: z.RefinementCtx
) => {
  if (options.preserveFolderStructure && options.keySchema?.includes("/")) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["keySchema"],
      message:
        'Key schema cannot contain "/" while Preserve folder structure is on, because the folders already form the path.'
    });
  }
};

export const BaseSecretSyncSchema = <T extends AnyZodObject | undefined = undefined>(
  additionalSyncOptions?: T
) => {
  const baseSyncOptionsSchema = z.object({
    initialSyncBehavior: z.nativeEnum(SecretSyncInitialSyncBehavior),
    disableSecretDeletion: z.boolean().optional().default(false),
    keySchema: z
      .string()
      .optional()
      .refine(
        (val) => {
          if (!val) return true;

          const allowedOptionalPlaceholders = ["{{environment}}"];

          const allowedPlaceholdersRegexPart = ["{{secretKey}}", ...allowedOptionalPlaceholders]
            .map((p) => p.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&")) // Escape regex special characters
            .join("|");

          const allowedContentRegex = new RegExp(
            `^([a-zA-Z0-9_\\-/]|${allowedPlaceholdersRegexPart})*$`
          );
          const contentIsValid = allowedContentRegex.test(val);

          const secretKeyCount = (val.match(/\{\{secretKey\}\}/g) || []).length;

          return contentIsValid && secretKeyCount === 1;
        },
        {
          message:
            "密钥模板必须且只能包含一个 {{secretKey}} 占位符，也可以包含 {{environment}} 占位符。除占位符外，仅允许使用字母和数字 (a-z, A-Z, 0-9)、短横线 (-)、下划线 (_) 和斜杠 (/)。"
        }
      )
  });

  const syncOptionsSchema = additionalSyncOptions
    ? baseSyncOptionsSchema.merge(additionalSyncOptions)
    : (baseSyncOptionsSchema as T extends AnyZodObject
        ? z.ZodObject<z.objectUtil.MergeShapes<typeof baseSyncOptionsSchema.shape, T["shape"]>>
        : typeof baseSyncOptionsSchema);

  return z.object({
    name: slugSchema({ field: "Name", max: 256 }),
    description: z.string().trim().max(256, "不能超过 256 个字符").optional(),
    connection: z
      .object({ name: z.string(), id: z.string().uuid() })
      .nullable()
      .refine((val) => val !== null, { message: "需要连接" }),
    environment: z.object({ slug: z.string(), id: z.string(), name: z.string() }),
    secretPath: z.string().min(1, "密钥路径为必填项"),
    includeAllSubFolders: z.boolean().optional(),
    syncOptions: syncOptionsSchema,
    isAutoSyncEnabled: z.boolean()
  });
};
