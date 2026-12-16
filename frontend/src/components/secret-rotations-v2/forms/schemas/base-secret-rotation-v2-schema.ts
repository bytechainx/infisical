import { z } from "zod";

import { AppConnection } from "@app/hooks/api/appConnections/enums";
import { slugSchema } from "@app/lib/schemas";

export const BaseSecretRotationSchema = z.object({
  name: slugSchema({ field: "Name" }),
  description: z.string().trim().max(256, "不能超过 256 个字符").nullish(),
  connection: z.object({
    name: z.string(),
    id: z.string().uuid(),
    app: z.nativeEnum(AppConnection).optional()
  }),
  environment: z.object({ slug: z.string(), id: z.string(), name: z.string() }),
  secretPath: z.string().min(1, "密钥路径为必填项"),
  isAutoRotationEnabled: z.boolean(),
  rotationInterval: z.coerce.number(),
  rotateAtUtc: z.object({
    hours: z.number(),
    minutes: z.number()
  })
});
