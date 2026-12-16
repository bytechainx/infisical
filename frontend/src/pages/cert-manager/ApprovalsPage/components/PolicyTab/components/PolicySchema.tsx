import ms from "ms";
import { z } from "zod";

import { ApprovalStepsSchema } from "@app/components/approvals";
import { ApprovalPolicyType, CertRequestPolicyOperation } from "@app/hooks/api/approvalPolicies";

const DurationSchema = (
  min = 86400,
  max = 2592000,
  msg = "Duration must be between 1 day and 30 days"
) =>
  z.string().refine(
    (val) => {
      if (!val || val === "") return true;
      const duration = ms(val) / 1000;
      return duration >= min && duration <= max;
    },
    { message: msg }
  );

export const PolicyFormSchema = z.object({
  name: z.string().min(1, "策略名称为必填项").max(128),
  policyType: z.nativeEnum(ApprovalPolicyType).default(ApprovalPolicyType.CertRequest),
  maxRequestTtl: DurationSchema().nullish(),
  conditions: z
    .object({
      profileNames: z.string().array().min(1, "必须至少有一个配置文件")
    })
    .array()
    .min(1, "至少需要一个条件"),
  operation: z.nativeEnum(CertRequestPolicyOperation).optional(),
  bypassForMachineIdentities: z.boolean().optional().default(false),
  steps: ApprovalStepsSchema
});

export type TPolicyForm = z.infer<typeof PolicyFormSchema>;
