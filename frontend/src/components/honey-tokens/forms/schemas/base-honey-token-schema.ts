import { z } from "zod";

import { HoneyTokenManagedBy } from "@app/hooks/api/honeyTokens/enums";
import { slugSchema } from "@app/lib/schemas";

export const BaseHoneyTokenSchema = z.object({
  name: slugSchema({ field: "Name" }),
  description: z.string().trim().max(256, "不能超过 256 个字符").nullish(),
  managedBy: z.nativeEnum(HoneyTokenManagedBy, { required_error: "Select an AWS account" }),
  environment: z.object({ slug: z.string(), id: z.string(), name: z.string() }),
  secretPath: z.string().min(1, "密钥路径为必填项")
});
