import { z } from "zod";

export type TPasswordRequirements = z.infer<typeof PasswordRequirementsSchema>;

export const PasswordRequirementsSchema = z
  .object({
    length: z
      .number({ invalid_type_error: "密码长度为必填项" })
      .min(1, "密码长度必须为正数")
      .max(250, "密码长度必须小于 250"),
    required: z.object({
      digits: z
        .number({ invalid_type_error: "必须填写数字位数" })
        .min(0, "数字位数必须为非负数"),
      lowercase: z
        .number({ invalid_type_error: "小写字母数量为必填项" })
        .min(0, "小写字母数量必须为非负数"),
      uppercase: z
        .number({ invalid_type_error: "大写字母数量为必填项" })
        .min(0, "大写字母数量必须为非负数"),
      symbols: z
        .number({ invalid_type_error: "符号数量为必填项" })
        .min(0, "符号数量不能为负数")
    }),
    allowedSymbols: z
      .string()
      .regex(/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?~]/, "无效符号")
      .optional()
      .transform((value) => value || "-_.~!*")
  })
  .refine(
    (data) => {
      return Object.values(data.required).some((count) => count > 0);
    },
    {
      message: "必须至少要求一种字符类型",
      path: ["required.digits"]
    }
  )
  .refine(
    (data) => {
      const total = Object.values(data.required).reduce((sum, count) => sum + count, 0);
      return total <= data.length;
    },
    { message: "所需字符数总和不能超过总长度", path: ["length"] }
  );

export const DEFAULT_PASSWORD_REQUIREMENTS = {
  length: 48,
  required: {
    lowercase: 1,
    uppercase: 1,
    digits: 1,
    symbols: 0
  },
  allowedSymbols: "-_.~!*"
};
