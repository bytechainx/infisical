import { z } from "zod";

import { isValidIpOrCidr } from "@app/helpers/ip";

/** Matches the backend — Cloudflare caps token names at 120 and we append a timestamp. */
export const CLOUDFLARE_TOKEN_NAME_MAX_LENGTH = 100;

export const CloudflareTokenIpRestrictionsSchema = z
  .string()
  .trim()
  .array()
  .optional()
  .refine(
    (ips) => !ips || ips.every(isValidIpOrCidr),
    "每一项都必须是有效的 IP 地址或 CIDR 网段"
  );

export const CloudflareTokenNameSchema = z
  .string()
  .trim()
  .min(1, "令牌名称为必填项")
  .max(CLOUDFLARE_TOKEN_NAME_MAX_LENGTH, "令牌名称过长");
