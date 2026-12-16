import slugify from "@sindresorhus/slugify";
import { z } from "zod";

interface SlugSchemaInputs {
  min?: number;
  max?: number;
  field?: string;
}

export const normalizeSlugInput = (value: string) => value.toLowerCase().replace(/\s+/g, "-");

export const slugSchema = ({ min = 1, max = 64, field = "Slug" }: SlugSchemaInputs = {}) => {
  return z
    .string()
    .trim()
    .min(min, {
      message: `${field} 字段至少需要 ${min} 个小写字符${min === 1 ? "" : "s"}`
    })
    .max(max, {
      message: `${field} 字段最多包含 ${max} 个小写字符${max === 1 ? "" : "s"}`
    })
    .refine((v) => slugify(v, { lowercase: true }) === v, {
      message: `${field} 字段只能包含小写字母、数字和连字符`
    });
};
