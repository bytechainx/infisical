import { z } from "zod";

import { createPasswordSchema } from "@app/components/utilities/checks/password/passwordPolicy";
import { TPasswordPolicy } from "@app/hooks/api/admin/types";

export const createAdminSignUpSchema = (
  passwordPolicy: TPasswordPolicy,
  isSetupTokenRequired: boolean
) =>
  z
    .object({
      firstName: z.string().trim().min(1, "名为必填项"),
      lastName: z.string().trim().optional(),
      email: z.string().trim().min(1, "邮箱为必填项").email("请输入有效的邮箱地址"),
      password: createPasswordSchema(passwordPolicy),
      confirmPassword: z.string().min(1, "请确认你的密码"),
      setupToken: isSetupTokenRequired
        ? z
            .string()
            .trim()
            .min(1, "必须提供配置令牌")
            .max(32, "设置令牌最多只能包含 32 个字符")
        : z.string().trim().optional()
    })
    .refine(({ confirmPassword, password }) => confirmPassword === password, {
      message: "密码不匹配",
      path: ["confirmPassword"]
    });

export type AdminSignUpFormData = z.infer<ReturnType<typeof createAdminSignUpSchema>>;
