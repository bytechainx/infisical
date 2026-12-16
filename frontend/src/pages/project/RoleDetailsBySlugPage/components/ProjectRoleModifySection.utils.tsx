import {
  BotIcon,
  EyeIcon,
  KeyRoundIcon,
  type LucideIcon,
  PencilIcon,
  ServerIcon,
  Share2Icon,
  UsersIcon
} from "lucide-react";
import picomatch from "picomatch";
import { z } from "zod";

import {
  ProjectPermissionActions,
  ProjectPermissionAgentVaultAccessBundleActions,
  ProjectPermissionAgentVaultProxyActions,
  ProjectPermissionAgentVaultHookActions,
  ProjectPermissionAgentVaultSessionActions,
  ProjectPermissionAgentVaultSkillActions,
  ProjectPermissionAgentVaultVariableActions,
  ProjectPermissionCertificateActions,
  ProjectPermissionCertificateAuthorityActions,
  ProjectPermissionCertificatePolicyActions,
  ProjectPermissionCertificateProfileActions,
  ProjectPermissionCmekActions,
  ProjectPermissionSub
} from "@app/context";
import {
  PermissionConditionOperators,
  ProjectPermissionAppConnectionActions,
  ProjectPermissionApplicationActions,
  ProjectPermissionApprovalRequestActions,
  ProjectPermissionApprovalRequestGrantActions,
  ProjectPermissionAuditLogsActions,
  ProjectPermissionCodeSigningActions,
  ProjectPermissionCommitsActions,
  ProjectPermissionDynamicSecretActions,
  ProjectPermissionGroupActions,
  ProjectPermissionHoneyTokenActions,
  ProjectPermissionHsmConnectorActions,
  ProjectPermissionIacRunActions,
  ProjectPermissionIacSettingsActions,
  ProjectPermissionIacStateActions,
  ProjectPermissionIacVariableActions,
  ProjectPermissionIdentityActions,
  ProjectPermissionInsightsActions,
  ProjectPermissionKmipActions,
  ProjectPermissionMemberActions,
  ProjectPermissionPkiCertificateInstallationActions,
  ProjectPermissionPkiDiscoveryActions,
  ProjectPermissionPkiSubscriberActions,
  ProjectPermissionPkiSyncActions,
  ProjectPermissionPkiTemplateActions,
  ProjectPermissionProjectFolderGrantActions,
  ProjectPermissionProxiedServiceActions,
  ProjectPermissionSecretActions,
  ProjectPermissionSecretApprovalRequestActions,
  ProjectPermissionSecretEventActions,
  ProjectPermissionSecretFolderActions,
  ProjectPermissionSecretRotationActions,
  ProjectPermissionSecretScanningConfigActions,
  ProjectPermissionSecretScanningDataSourceActions,
  ProjectPermissionSecretScanningFindingActions,
  ProjectPermissionSecretSyncActions,
  TPermissionCondition,
  TPermissionConditionOperators
} from "@app/context/ProjectPermissionContext/types";
import { isInfisicalCloud } from "@app/helpers/platform";
import { ProjectType } from "@app/hooks/api/projects/types";
import { TProjectPermission } from "@app/hooks/api/roles/types";

const GeneralPolicyActionSchema = z.object({
  read: z.boolean().optional(),
  edit: z.boolean().optional(),
  delete: z.boolean().optional(),
  create: z.boolean().optional()
});

const AuditLogsPolicyActionSchema = z.object({
  [ProjectPermissionAuditLogsActions.Read]: z.boolean().optional(),
  [ProjectPermissionAuditLogsActions.Edit]: z.boolean().optional()
});

const InsightsPolicyActionSchema = z.object({
  [ProjectPermissionInsightsActions.Read]: z.boolean().optional(),
  [ProjectPermissionInsightsActions.GenerateReport]: z.boolean().optional(),
  [ProjectPermissionInsightsActions.DeleteReport]: z.boolean().optional()
});

const HoneyTokenPolicyActionSchema = z.object({
  [ProjectPermissionHoneyTokenActions.Read]: z.boolean().optional(),
  [ProjectPermissionHoneyTokenActions.ReadCredentials]: z.boolean().optional(),
  [ProjectPermissionHoneyTokenActions.Create]: z.boolean().optional(),
  [ProjectPermissionHoneyTokenActions.Edit]: z.boolean().optional(),
  [ProjectPermissionHoneyTokenActions.Reset]: z.boolean().optional(),
  [ProjectPermissionHoneyTokenActions.Revoke]: z.boolean().optional()
});

const ProxiedServicePolicyActionSchema = z.object({
  [ProjectPermissionProxiedServiceActions.Read]: z.boolean().optional(),
  [ProjectPermissionProxiedServiceActions.Create]: z.boolean().optional(),
  [ProjectPermissionProxiedServiceActions.Edit]: z.boolean().optional(),
  [ProjectPermissionProxiedServiceActions.Delete]: z.boolean().optional(),
  [ProjectPermissionProxiedServiceActions.Proxy]: z.boolean().optional(),
  [ProjectPermissionProxiedServiceActions.ReportUsage]: z.boolean().optional()
});

const CertificatePolicyActionSchema = z.object({
  [ProjectPermissionCertificateActions.Create]: z.boolean().optional(),
  [ProjectPermissionCertificateActions.Delete]: z.boolean().optional(),
  [ProjectPermissionCertificateActions.Edit]: z.boolean().optional(),
  [ProjectPermissionCertificateActions.Read]: z.boolean().optional(),
  [ProjectPermissionCertificateActions.ReadPrivateKey]: z.boolean().optional(),
  [ProjectPermissionCertificateActions.Import]: z.boolean().optional()
});

const CertificateAuthorityPolicyActionSchema = z.object({
  [ProjectPermissionCertificateAuthorityActions.Create]: z.boolean().optional(),
  [ProjectPermissionCertificateAuthorityActions.Delete]: z.boolean().optional(),
  [ProjectPermissionCertificateAuthorityActions.Edit]: z.boolean().optional(),
  [ProjectPermissionCertificateAuthorityActions.Read]: z.boolean().optional(),
  [ProjectPermissionCertificateAuthorityActions.IssueCACertificate]: z.boolean().optional(),
  [ProjectPermissionCertificateAuthorityActions.SignIntermediate]: z.boolean().optional()
});

const SecretPolicyActionSchema = z.object({
  [ProjectPermissionSecretActions.DescribeAndReadValue]: z.boolean().optional(), // existing read, gives both describe and read value
  [ProjectPermissionSecretActions.DescribeSecret]: z.boolean().optional(),
  [ProjectPermissionSecretActions.ReadValue]: z.boolean().optional(),
  [ProjectPermissionSecretActions.Edit]: z.boolean().optional(),
  [ProjectPermissionSecretActions.Delete]: z.boolean().optional(),
  [ProjectPermissionSecretActions.Create]: z.boolean().optional(),
  [ProjectPermissionSecretActions.Subscribe]: z.boolean().optional()
});

const ApprovalPolicyActionSchema = z.object({
  [ProjectPermissionActions.Read]: z.boolean().optional(),
  [ProjectPermissionActions.Edit]: z.boolean().optional(),
  [ProjectPermissionActions.Delete]: z.boolean().optional(),
  [ProjectPermissionActions.Create]: z.boolean().optional()
});

const CmekPolicyActionSchema = z.object({
  [ProjectPermissionCmekActions.Read]: z.boolean().optional(),
  [ProjectPermissionCmekActions.Edit]: z.boolean().optional(),
  [ProjectPermissionCmekActions.Delete]: z.boolean().optional(),
  [ProjectPermissionCmekActions.Create]: z.boolean().optional(),
  [ProjectPermissionCmekActions.Encrypt]: z.boolean().optional(),
  [ProjectPermissionCmekActions.Decrypt]: z.boolean().optional(),
  [ProjectPermissionCmekActions.Sign]: z.boolean().optional(),
  [ProjectPermissionCmekActions.Verify]: z.boolean().optional(),
  [ProjectPermissionCmekActions.GenerateMac]: z.boolean().optional(),
  [ProjectPermissionCmekActions.VerifyMac]: z.boolean().optional(),
  [ProjectPermissionCmekActions.Rotate]: z.boolean().optional(),
  [ProjectPermissionCmekActions.ExportPrivateKey]: z.boolean().optional(),
  [ProjectPermissionCmekActions.PublishPublicKey]: z.boolean().optional()
});

const DynamicSecretPolicyActionSchema = z.object({
  [ProjectPermissionDynamicSecretActions.ReadRootCredential]: z.boolean().optional(),
  [ProjectPermissionDynamicSecretActions.EditRootCredential]: z.boolean().optional(),
  [ProjectPermissionDynamicSecretActions.DeleteRootCredential]: z.boolean().optional(),
  [ProjectPermissionDynamicSecretActions.CreateRootCredential]: z.boolean().optional(),
  [ProjectPermissionDynamicSecretActions.Lease]: z.boolean().optional()
});

const SecretSyncPolicyActionSchema = z.object({
  [ProjectPermissionSecretSyncActions.Read]: z.boolean().optional(),
  [ProjectPermissionSecretSyncActions.Create]: z.boolean().optional(),
  [ProjectPermissionSecretSyncActions.Edit]: z.boolean().optional(),
  [ProjectPermissionSecretSyncActions.Delete]: z.boolean().optional(),
  [ProjectPermissionSecretSyncActions.SyncSecrets]: z.boolean().optional(),
  [ProjectPermissionSecretSyncActions.ImportSecrets]: z.boolean().optional(),
  [ProjectPermissionSecretSyncActions.RemoveSecrets]: z.boolean().optional()
});

const PkiSyncPolicyActionSchema = z.object({
  [ProjectPermissionPkiSyncActions.Read]: z.boolean().optional(),
  [ProjectPermissionPkiSyncActions.Create]: z.boolean().optional(),
  [ProjectPermissionPkiSyncActions.Edit]: z.boolean().optional(),
  [ProjectPermissionPkiSyncActions.Delete]: z.boolean().optional(),
  [ProjectPermissionPkiSyncActions.SyncCertificates]: z.boolean().optional(),
  [ProjectPermissionPkiSyncActions.ImportCertificates]: z.boolean().optional(),
  [ProjectPermissionPkiSyncActions.RemoveCertificates]: z.boolean().optional(),
  [ProjectPermissionPkiSyncActions.SetPostSyncCommand]: z.boolean().optional(),
  [ProjectPermissionPkiSyncActions.SetTargetHost]: z.boolean().optional(),
  [ProjectPermissionPkiSyncActions.SetHealthCheckCommand]: z.boolean().optional()
});

const CommitPolicyActionSchema = z.object({
  [ProjectPermissionCommitsActions.Read]: z.boolean().optional(),
  [ProjectPermissionCommitsActions.PerformRollback]: z.boolean().optional()
});

const SecretRotationPolicyActionSchema = z.object({
  [ProjectPermissionSecretRotationActions.Read]: z.boolean().optional(),
  [ProjectPermissionSecretRotationActions.ReadGeneratedCredentials]: z.boolean().optional(),
  [ProjectPermissionSecretRotationActions.Create]: z.boolean().optional(),
  [ProjectPermissionSecretRotationActions.Edit]: z.boolean().optional(),
  [ProjectPermissionSecretRotationActions.Delete]: z.boolean().optional(),
  [ProjectPermissionSecretRotationActions.RotateSecrets]: z.boolean().optional()
});

const SecretScanningDataSourcePolicyActionSchema = z.object({
  [ProjectPermissionSecretScanningDataSourceActions.Read]: z.boolean().optional(),
  [ProjectPermissionSecretScanningDataSourceActions.Create]: z.boolean().optional(),
  [ProjectPermissionSecretScanningDataSourceActions.Edit]: z.boolean().optional(),
  [ProjectPermissionSecretScanningDataSourceActions.Delete]: z.boolean().optional(),
  [ProjectPermissionSecretScanningDataSourceActions.ReadScans]: z.boolean().optional(),
  [ProjectPermissionSecretScanningDataSourceActions.ReadResources]: z.boolean().optional(),
  [ProjectPermissionSecretScanningDataSourceActions.TriggerScans]: z.boolean().optional()
});

const SecretScanningFindingPolicyActionSchema = z.object({
  [ProjectPermissionSecretScanningFindingActions.Read]: z.boolean().optional(),
  [ProjectPermissionSecretScanningFindingActions.Update]: z.boolean().optional()
});

const SecretScanningConfigPolicyActionSchema = z.object({
  [ProjectPermissionSecretScanningConfigActions.Read]: z.boolean().optional(),
  [ProjectPermissionSecretScanningConfigActions.Update]: z.boolean().optional()
});

const AppConnectionPolicyActionSchema = z.object({
  [ProjectPermissionAppConnectionActions.Create]: z.boolean().optional(),
  [ProjectPermissionAppConnectionActions.Read]: z.boolean().optional(),
  [ProjectPermissionAppConnectionActions.Edit]: z.boolean().optional(),
  [ProjectPermissionAppConnectionActions.Delete]: z.boolean().optional(),
  [ProjectPermissionAppConnectionActions.Connect]: z.boolean().optional(),
  [ProjectPermissionAppConnectionActions.RotateCredentials]: z.boolean().optional()
});

const HsmConnectorPolicyActionSchema = z.object({
  [ProjectPermissionHsmConnectorActions.Read]: z.boolean().optional(),
  [ProjectPermissionHsmConnectorActions.Create]: z.boolean().optional(),
  [ProjectPermissionHsmConnectorActions.Edit]: z.boolean().optional(),
  [ProjectPermissionHsmConnectorActions.Delete]: z.boolean().optional(),
  [ProjectPermissionHsmConnectorActions.Test]: z.boolean().optional(),
  [ProjectPermissionHsmConnectorActions.Attach]: z.boolean().optional()
});

const KmipPolicyActionSchema = z.object({
  [ProjectPermissionKmipActions.ReadClients]: z.boolean().optional(),
  [ProjectPermissionKmipActions.CreateClients]: z.boolean().optional(),
  [ProjectPermissionKmipActions.UpdateClients]: z.boolean().optional(),
  [ProjectPermissionKmipActions.DeleteClients]: z.boolean().optional(),
  [ProjectPermissionKmipActions.GenerateClientCertificates]: z.boolean().optional()
});

const PkiSubscriberPolicyActionSchema = z.object({
  [ProjectPermissionPkiSubscriberActions.Read]: z.boolean().optional(),
  [ProjectPermissionPkiSubscriberActions.Create]: z.boolean().optional(),
  [ProjectPermissionPkiSubscriberActions.Edit]: z.boolean().optional(),
  [ProjectPermissionPkiSubscriberActions.Delete]: z.boolean().optional(),
  [ProjectPermissionPkiSubscriberActions.ListCerts]: z.boolean().optional()
});

const PkiTemplatePolicyActionSchema = z.object({
  [ProjectPermissionPkiTemplateActions.Read]: z.boolean().optional(),
  [ProjectPermissionPkiTemplateActions.Create]: z.boolean().optional(),
  [ProjectPermissionPkiTemplateActions.Edit]: z.boolean().optional(),
  [ProjectPermissionPkiTemplateActions.Delete]: z.boolean().optional(),
  [ProjectPermissionPkiTemplateActions.ListCerts]: z.boolean().optional()
});
const CertificateProfilePolicyActionSchema = z.object({
  [ProjectPermissionCertificateProfileActions.Read]: z.boolean().optional(),
  [ProjectPermissionCertificateProfileActions.Create]: z.boolean().optional(),
  [ProjectPermissionCertificateProfileActions.Edit]: z.boolean().optional(),
  [ProjectPermissionCertificateProfileActions.Delete]: z.boolean().optional(),
  [ProjectPermissionCertificateProfileActions.IssueCert]: z.boolean().optional(),
  [ProjectPermissionCertificateProfileActions.RevealAcmeEabSecret]: z.boolean().optional(),
  [ProjectPermissionCertificateProfileActions.RotateAcmeEabSecret]: z.boolean().optional(),
  [ProjectPermissionCertificateProfileActions.ManageApplicationAttachments]: z.boolean().optional()
});

const CertificatePolicyPolicyActionSchema = z.object({
  [ProjectPermissionCertificatePolicyActions.Read]: z.boolean().optional(),
  [ProjectPermissionCertificatePolicyActions.Create]: z.boolean().optional(),
  [ProjectPermissionCertificatePolicyActions.Edit]: z.boolean().optional(),
  [ProjectPermissionCertificatePolicyActions.Delete]: z.boolean().optional()
});

const SecretEventsPolicyActionSchema = z.object({
  [ProjectPermissionSecretEventActions.SubscribeToCreationEvents]: z.boolean().optional(),
  [ProjectPermissionSecretEventActions.SubscribeToUpdateEvents]: z.boolean().optional(),
  [ProjectPermissionSecretEventActions.SubscribeToDeletionEvents]: z.boolean().optional(),
  [ProjectPermissionSecretEventActions.SubscribeToImportMutationEvents]: z.boolean().optional()
});

const ApprovalRequestPolicyActionSchema = z.object({
  [ProjectPermissionApprovalRequestActions.Read]: z.boolean().optional(),
  [ProjectPermissionApprovalRequestActions.Create]: z.boolean().optional()
});

const ApprovalRequestGrantPolicyActionSchema = z.object({
  [ProjectPermissionApprovalRequestGrantActions.Read]: z.boolean().optional(),
  [ProjectPermissionApprovalRequestGrantActions.Revoke]: z.boolean().optional()
});

const AgentVaultAccessBundlePolicyActionSchema = z.object({
  [ProjectPermissionAgentVaultAccessBundleActions.Read]: z.boolean().optional(),
  [ProjectPermissionAgentVaultAccessBundleActions.Create]: z.boolean().optional(),
  [ProjectPermissionAgentVaultAccessBundleActions.Edit]: z.boolean().optional(),
  [ProjectPermissionAgentVaultAccessBundleActions.Delete]: z.boolean().optional(),
  [ProjectPermissionAgentVaultAccessBundleActions.ManageMembers]: z.boolean().optional(),
  inverted: z.boolean().optional()
});

const AgentVaultSessionPolicyActionSchema = z.object({
  [ProjectPermissionAgentVaultSessionActions.Read]: z.boolean().optional(),
  [ProjectPermissionAgentVaultSessionActions.Create]: z.boolean().optional(),
  [ProjectPermissionAgentVaultSessionActions.Edit]: z.boolean().optional(),
  [ProjectPermissionAgentVaultSessionActions.Revoke]: z.boolean().optional(),
  [ProjectPermissionAgentVaultSessionActions.ReadAny]: z.boolean().optional(),
  [ProjectPermissionAgentVaultSessionActions.EditAny]: z.boolean().optional(),
  [ProjectPermissionAgentVaultSessionActions.RevokeAny]: z.boolean().optional(),
  [ProjectPermissionAgentVaultSessionActions.CreateWithInlineServices]: z.boolean().optional(),
  [ProjectPermissionAgentVaultSessionActions.CreateWithInlineSkills]: z.boolean().optional(),
  inverted: z.boolean().optional()
});

const AgentVaultProxyPolicyActionSchema = z.object({
  [ProjectPermissionAgentVaultProxyActions.Read]: z.boolean().optional(),
  [ProjectPermissionAgentVaultProxyActions.Create]: z.boolean().optional(),
  [ProjectPermissionAgentVaultProxyActions.Edit]: z.boolean().optional(),
  [ProjectPermissionAgentVaultProxyActions.Delete]: z.boolean().optional(),
  [ProjectPermissionAgentVaultProxyActions.IssueToken]: z.boolean().optional(),
  [ProjectPermissionAgentVaultProxyActions.Revoke]: z.boolean().optional(),
  inverted: z.boolean().optional()
});

const AgentVaultSkillPolicyActionSchema = z.object({
  [ProjectPermissionAgentVaultSkillActions.Read]: z.boolean().optional(),
  [ProjectPermissionAgentVaultSkillActions.Create]: z.boolean().optional(),
  [ProjectPermissionAgentVaultSkillActions.Edit]: z.boolean().optional(),
  [ProjectPermissionAgentVaultSkillActions.Delete]: z.boolean().optional(),
  inverted: z.boolean().optional()
});

const AgentVaultHookPolicyActionSchema = z.object({
  [ProjectPermissionAgentVaultHookActions.Read]: z.boolean().optional(),
  [ProjectPermissionAgentVaultHookActions.Create]: z.boolean().optional(),
  [ProjectPermissionAgentVaultHookActions.Edit]: z.boolean().optional(),
  [ProjectPermissionAgentVaultHookActions.Delete]: z.boolean().optional(),
  inverted: z.boolean().optional()
});

const IacRunsPolicyActionSchema = z.object({
  [ProjectPermissionIacRunActions.Read]: z.boolean().optional(),
  [ProjectPermissionIacRunActions.Plan]: z.boolean().optional(),
  [ProjectPermissionIacRunActions.Apply]: z.boolean().optional(),
  [ProjectPermissionIacRunActions.Cancel]: z.boolean().optional(),
  inverted: z.boolean().optional()
});

const IacVariablesPolicyActionSchema = z.object({
  [ProjectPermissionIacVariableActions.Read]: z.boolean().optional(),
  [ProjectPermissionIacVariableActions.Create]: z.boolean().optional(),
  [ProjectPermissionIacVariableActions.Edit]: z.boolean().optional(),
  [ProjectPermissionIacVariableActions.Delete]: z.boolean().optional(),
  [ProjectPermissionIacVariableActions.ManageEnvironment]: z.boolean().optional(),
  inverted: z.boolean().optional()
});

const IacStatePolicyActionSchema = z.object({
  [ProjectPermissionIacStateActions.Read]: z.boolean().optional(),
  [ProjectPermissionIacStateActions.ReadRaw]: z.boolean().optional(),
  [ProjectPermissionIacStateActions.Lock]: z.boolean().optional(),
  [ProjectPermissionIacStateActions.ForceUnlock]: z.boolean().optional(),
  [ProjectPermissionIacStateActions.Import]: z.boolean().optional(),
  inverted: z.boolean().optional()
});

const IacSettingsPolicyActionSchema = z.object({
  [ProjectPermissionIacSettingsActions.Read]: z.boolean().optional(),
  [ProjectPermissionIacSettingsActions.Edit]: z.boolean().optional(),
  inverted: z.boolean().optional()
});

const AgentVaultVariablePolicyActionSchema = z.object({
  [ProjectPermissionAgentVaultVariableActions.Read]: z.boolean().optional(),
  [ProjectPermissionAgentVaultVariableActions.Create]: z.boolean().optional(),
  [ProjectPermissionAgentVaultVariableActions.Edit]: z.boolean().optional(),
  [ProjectPermissionAgentVaultVariableActions.Delete]: z.boolean().optional(),
  [ProjectPermissionAgentVaultVariableActions.ReadValue]: z.boolean().optional(),
  inverted: z.boolean().optional()
});

const ProjectFolderGrantPolicyActionSchema = z.object({
  [ProjectPermissionProjectFolderGrantActions.ReadGrant]: z.boolean().optional(),
  [ProjectPermissionProjectFolderGrantActions.CreateGrant]: z.boolean().optional(),
  [ProjectPermissionProjectFolderGrantActions.RevokeGrant]: z.boolean().optional()
});

const SecretFolderPolicyActionSchema = GeneralPolicyActionSchema.extend({
  [ProjectPermissionSecretFolderActions.ManageAccess]: z.boolean().optional()
});

const SecretApprovalRequestPolicyActionSchema = z.object({
  [ProjectPermissionSecretApprovalRequestActions.Read]: z.boolean().optional()
});

const SecretRollbackPolicyActionSchema = z.object({
  read: z.boolean().optional(),
  create: z.boolean().optional()
});

const WorkspacePolicyActionSchema = z.object({
  edit: z.boolean().optional(),
  delete: z.boolean().optional()
});

type SubjectValidationConfig = {
  allowedSubjects?: Set<string>;
  forbiddenSubjects?: Set<string>;
  globPattern?: string;
};

const validateAssignableActionFormat = (
  value: string,
  config: SubjectValidationConfig | null
): string | null => {
  const colonIndex = value.indexOf(":");
  if (colonIndex === -1 || colonIndex === 0 || colonIndex === value.length - 1) {
    return "Must follow format {subject}:{action} (e.g., secrets:describeSecret)";
  }
  const subject = value.slice(0, colonIndex).trim();
  const action = value.slice(colonIndex + 1).trim();
  if (!subject || !action) {
    return "Must follow format {subject}:{action} (e.g., secrets:describeSecret)";
  }
  if (config?.forbiddenSubjects?.has(subject)) {
    return `Subject "${subject}" is forbidden by the assignable subject condition`;
  }
  if (config?.allowedSubjects && !config.allowedSubjects.has(subject)) {
    return `Subject "${subject}" is not in the assignable subject list`;
  }
  if (config?.globPattern && !picomatch.isMatch(subject, config.globPattern)) {
    return `Subject "${subject}" does not match the assignable subject pattern "${config.globPattern}"`;
  }
  return null;
};

const ConditionSchema = z
  .object({
    operator: z.string(),
    lhs: z.string(),
    rhs: z.string().min(1)
  })
  .array()
  .optional()
  .default([])
  .superRefine((conditions, ctx) => {
    const lhsOperatorSet = new Set<string>();

    conditions.forEach((el, index) => {
      const { lhs, operator, rhs } = el;

      const key = `${lhs}-${operator}`;
      if (lhsOperatorSet.has(key)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Duplicate operator found for this condition",
          path: [index, "lhs"]
        });
      }
      lhsOperatorSet.add(key);

      if (lhs === "secretPath" && operator !== PermissionConditionOperators.$GLOB) {
        const isValid =
          operator === PermissionConditionOperators.$IN
            ? rhs.split(",").every((i) => i.trim().startsWith("/"))
            : rhs.trim().startsWith("/");

        if (!isValid) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Invalid Secret Path. Must start with '/'",
            path: [index, "rhs"]
          });
        }
      }

      if (lhs === "action") {
        const assignableSubjectsCondition = conditions.find((c) => c.lhs === "subject");

        let subjectConfig: SubjectValidationConfig | null = null;
        if (assignableSubjectsCondition != null) {
          const subjectOperator = assignableSubjectsCondition.operator;
          const subjectValues = assignableSubjectsCondition.rhs
            .split(",")
            .map((v) => v.trim())
            .filter(Boolean);
          if (subjectOperator === PermissionConditionOperators.$IN) {
            subjectConfig = { allowedSubjects: new Set(subjectValues) };
          } else if (subjectOperator === PermissionConditionOperators.$EQ) {
            const trimmed = assignableSubjectsCondition.rhs.trim();
            if (trimmed) {
              subjectConfig = { allowedSubjects: new Set([trimmed]) };
            }
          } else if (subjectOperator === PermissionConditionOperators.$NEQ) {
            const trimmed = assignableSubjectsCondition.rhs.trim();
            if (trimmed) {
              subjectConfig = { forbiddenSubjects: new Set([trimmed]) };
            }
          } else if (subjectOperator === PermissionConditionOperators.$GLOB) {
            const trimmed = assignableSubjectsCondition.rhs.trim();
            if (trimmed) {
              subjectConfig = { globPattern: trimmed };
            }
          }
        }

        const valuesToValidate =
          operator === PermissionConditionOperators.$IN
            ? rhs
                .split(",")
                .map((v) => v.trim())
                .filter(Boolean)
            : [rhs.trim()];

        const error = valuesToValidate
          .map((v) => validateAssignableActionFormat(v, subjectConfig))
          .find((e) => e !== null);
        if (error) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: error,
            path: [index, "rhs"]
          });
        }
      }

      if (operator === PermissionConditionOperators.$EQ && rhs.includes(",")) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            '"Equal" checks cannot contain comma separated values. Use "IN" operator instead.',
          path: [index, "rhs"]
        });
      }

      if (operator === PermissionConditionOperators.$NEQ && rhs.includes(",")) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            '"Not Equal" checks cannot contain comma separated values. Use "IN" operator with "Forbid" instead.',
          path: [index, "rhs"]
        });
      }
    });
  });

// Unified mapping of permission subjects to their actions and allowed condition keys
// Actions without restrictions (undefined or not in map) allow all conditions
export type ActionAllowedConditionsType = Partial<
  Record<ProjectPermissionSub, Partial<Record<string, string[]>>>
>;

export const ACTION_ALLOWED_CONDITIONS: ActionAllowedConditionsType = {
  [ProjectPermissionSub.Member]: {
    [ProjectPermissionMemberActions.Read]: [],
    [ProjectPermissionMemberActions.Create]: [],
    [ProjectPermissionMemberActions.Edit]: [],
    [ProjectPermissionMemberActions.Delete]: [],
    [ProjectPermissionMemberActions.AssumePrivileges]: ["userEmail"],
    [ProjectPermissionMemberActions.GrantPrivileges]: [
      "userEmail",
      "assignableRole",
      "assignableSubject",
      "assignableAction"
    ],
    [ProjectPermissionMemberActions.AssignRole]: ["userEmail", "assignableRole"],
    [ProjectPermissionMemberActions.AssignAdditionalPrivileges]: [
      "userEmail",
      "assignableSubject",
      "assignableAction"
    ]
  },
  [ProjectPermissionSub.Identity]: {
    [ProjectPermissionIdentityActions.Read]: ["identityId"],
    [ProjectPermissionIdentityActions.Create]: [],
    [ProjectPermissionIdentityActions.Edit]: ["identityId"],
    [ProjectPermissionIdentityActions.Delete]: ["identityId"],
    [ProjectPermissionIdentityActions.GrantPrivileges]: [
      "identityId",
      "assignableRole",
      "assignableSubject",
      "assignableAction"
    ],
    [ProjectPermissionIdentityActions.AssignRole]: ["identityId", "assignableRole"],
    [ProjectPermissionIdentityActions.AssignAdditionalPrivileges]: [
      "identityId",
      "assignableSubject",
      "assignableAction"
    ],
    [ProjectPermissionIdentityActions.AssumePrivileges]: ["identityId"],
    [ProjectPermissionIdentityActions.RevokeAuth]: ["identityId"],
    [ProjectPermissionIdentityActions.EditAuth]: ["identityId"],
    [ProjectPermissionIdentityActions.CreateToken]: ["identityId"],
    [ProjectPermissionIdentityActions.GetToken]: ["identityId"],
    [ProjectPermissionIdentityActions.DeleteToken]: ["identityId"]
  },
  [ProjectPermissionSub.Groups]: {
    [ProjectPermissionGroupActions.Read]: [],
    [ProjectPermissionGroupActions.Create]: [],
    [ProjectPermissionGroupActions.Edit]: [],
    [ProjectPermissionGroupActions.Delete]: [],
    [ProjectPermissionGroupActions.GrantPrivileges]: ["groupName", "assignableRole"],
    [ProjectPermissionGroupActions.AssignRole]: ["groupName", "assignableRole"]
  }
};

// Utility function to get action labels from PROJECT_PERMISSION_OBJECT
// This is called lazily at validation time, not at module load time
export const getActionLabelsForSubject = (
  subject: ProjectPermissionSub
): Record<string, string> => {
  /* eslint-disable @typescript-eslint/no-use-before-define */
  const subjectConfig =
    PROJECT_PERMISSION_OBJECT[subject as keyof typeof PROJECT_PERMISSION_OBJECT];
  /* eslint-enable @typescript-eslint/no-use-before-define */
  if (!subjectConfig?.actions) return {};

  return subjectConfig.actions.reduce(
    (acc, action) => {
      acc[action.value as string] = action.label;
      return acc;
    },
    {} as Record<string, string>
  );
};

// Factory function to create policy schemas with condition validation for any subject
function createPolicySchemaWithConditions<TSchema extends z.AnyZodObject>(
  baseSchema: TSchema,
  subject: ProjectPermissionSub,
  actionsEnum: Record<string, string>
) {
  const subjectConditions = ACTION_ALLOWED_CONDITIONS[subject];

  return baseSchema
    .extend({
      inverted: z.boolean().optional(),
      conditions: ConditionSchema
    })
    .superRefine((data, ctx) => {
      if (!subjectConditions) return;
      const conditions = data.conditions as Array<{ lhs: string }> | undefined;
      if (!conditions || conditions.length === 0) return;

      const selectedActions = Object.entries(data)
        .filter(([key, value]) => value === true && Object.values(actionsEnum).includes(key))
        .map(([key]) => key);

      if (selectedActions.length === 0) return;

      const actionLabels = getActionLabelsForSubject(subject);

      conditions.forEach((condition, index) => {
        const conditionKey = condition.lhs;

        const disallowingActions = selectedActions.filter((action) => {
          const allowedConditions = subjectConditions[action];
          if (!allowedConditions) return false;
          return !allowedConditions.includes(conditionKey);
        });

        if (disallowingActions.length > 0) {
          const actionNames = disallowingActions
            .map((action) => actionLabels[action] || action)
            .join(", ");
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `This condition is not available for the actions: ${actionNames}.`,
            path: ["conditions", index, "lhs"]
          });
        }
      });
    });
}

// Create schema with condition validation for Secrets
const SecretPolicyActionWithConditionsSchema = createPolicySchemaWithConditions(
  SecretPolicyActionSchema,
  ProjectPermissionSub.Secrets,
  ProjectPermissionSecretActions
);

// Create schema with condition validation for Member
const MemberPolicyActionSchema = createPolicySchemaWithConditions(
  z.object({
    [ProjectPermissionMemberActions.Read]: z.boolean().optional(),
    [ProjectPermissionMemberActions.Create]: z.boolean().optional(),
    [ProjectPermissionMemberActions.Edit]: z.boolean().optional(),
    [ProjectPermissionMemberActions.Delete]: z.boolean().optional(),
    [ProjectPermissionMemberActions.GrantPrivileges]: z.boolean().optional(),
    [ProjectPermissionMemberActions.AssignRole]: z.boolean().optional(),
    [ProjectPermissionMemberActions.AssignAdditionalPrivileges]: z.boolean().optional(),
    [ProjectPermissionMemberActions.AssumePrivileges]: z.boolean().optional()
  }),
  ProjectPermissionSub.Member,
  ProjectPermissionMemberActions
);

// Create schema with condition validation for Identity
const IdentityPolicyActionSchema = createPolicySchemaWithConditions(
  z.object({
    [ProjectPermissionIdentityActions.Read]: z.boolean().optional(),
    [ProjectPermissionIdentityActions.Create]: z.boolean().optional(),
    [ProjectPermissionIdentityActions.Edit]: z.boolean().optional(),
    [ProjectPermissionIdentityActions.Delete]: z.boolean().optional(),
    [ProjectPermissionIdentityActions.GrantPrivileges]: z.boolean().optional(),
    [ProjectPermissionIdentityActions.AssignRole]: z.boolean().optional(),
    [ProjectPermissionIdentityActions.AssignAdditionalPrivileges]: z.boolean().optional(),
    [ProjectPermissionIdentityActions.AssumePrivileges]: z.boolean().optional(),
    [ProjectPermissionIdentityActions.RevokeAuth]: z.boolean().optional(),
    [ProjectPermissionIdentityActions.EditAuth]: z.boolean().optional(),
    [ProjectPermissionIdentityActions.GetToken]: z.boolean().optional(),
    [ProjectPermissionIdentityActions.CreateToken]: z.boolean().optional(),
    [ProjectPermissionIdentityActions.DeleteToken]: z.boolean().optional()
  }),
  ProjectPermissionSub.Identity,
  ProjectPermissionIdentityActions
);

// Create schema with condition validation for Groups
const GroupPolicyActionSchemaWithConditions = createPolicySchemaWithConditions(
  z.object({
    [ProjectPermissionGroupActions.Read]: z.boolean().optional(),
    [ProjectPermissionGroupActions.Create]: z.boolean().optional(),
    [ProjectPermissionGroupActions.Edit]: z.boolean().optional(),
    [ProjectPermissionGroupActions.Delete]: z.boolean().optional(),
    [ProjectPermissionGroupActions.GrantPrivileges]: z.boolean().optional(),
    [ProjectPermissionGroupActions.AssignRole]: z.boolean().optional()
  }),
  ProjectPermissionSub.Groups,
  ProjectPermissionGroupActions
);

export const projectRoleFormSchema = z.object({
  name: z.string().trim(),
  description: z.string().trim().nullish(),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .refine((val) => val !== "custom", { message: "不能使用 custom，因为它是关键字" }),
  permissions: z
    .object({
      [ProjectPermissionSub.Secrets]: SecretPolicyActionWithConditionsSchema.array().default([]),
      [ProjectPermissionSub.SecretFolders]: SecretFolderPolicyActionSchema.extend({
        inverted: z.boolean().optional(),
        conditions: ConditionSchema
      })
        .array()
        .default([]),
      [ProjectPermissionSub.SecretImports]: GeneralPolicyActionSchema.extend({
        inverted: z.boolean().optional(),
        conditions: ConditionSchema
      })
        .array()
        .default([]),
      [ProjectPermissionSub.DynamicSecrets]: DynamicSecretPolicyActionSchema.extend({
        inverted: z.boolean().optional(),
        conditions: ConditionSchema
      })
        .array()
        .default([]),
      [ProjectPermissionSub.Identity]: IdentityPolicyActionSchema.array().default([]),
      [ProjectPermissionSub.SecretSyncs]: SecretSyncPolicyActionSchema.extend({
        inverted: z.boolean().optional(),
        conditions: ConditionSchema
      })
        .array()
        .default([]),
      [ProjectPermissionSub.AppConnections]: AppConnectionPolicyActionSchema.extend({
        inverted: z.boolean().optional(),
        conditions: ConditionSchema
      })
        .array()
        .default([]),
      [ProjectPermissionSub.HsmConnectors]: HsmConnectorPolicyActionSchema.array().default([]),
      [ProjectPermissionSub.PkiSyncs]: PkiSyncPolicyActionSchema.extend({
        inverted: z.boolean().optional(),
        conditions: ConditionSchema
      })
        .array()
        .default([]),

      [ProjectPermissionSub.Commits]: CommitPolicyActionSchema.extend({
        inverted: z.boolean().optional(),
        conditions: ConditionSchema
      })
        .array()
        .default([]),
      [ProjectPermissionSub.Member]: MemberPolicyActionSchema.array().default([]),
      [ProjectPermissionSub.Groups]: GroupPolicyActionSchemaWithConditions.array().default([]),
      [ProjectPermissionSub.Role]: GeneralPolicyActionSchema.array().default([]),
      [ProjectPermissionSub.Integrations]: GeneralPolicyActionSchema.array().default([]),
      [ProjectPermissionSub.Webhooks]: GeneralPolicyActionSchema.array().default([]),
      [ProjectPermissionSub.ServiceTokens]: GeneralPolicyActionSchema.array().default([]),
      [ProjectPermissionSub.HoneyTokens]: HoneyTokenPolicyActionSchema.extend({
        inverted: z.boolean().optional(),
        conditions: ConditionSchema
      })
        .array()
        .default([]),
      [ProjectPermissionSub.ProxiedServices]: ProxiedServicePolicyActionSchema.extend({
        inverted: z.boolean().optional(),
        conditions: ConditionSchema
      })
        .array()
        .default([]),
      [ProjectPermissionSub.Settings]: GeneralPolicyActionSchema.array().default([]),
      [ProjectPermissionSub.SecretValidationRules]: GeneralPolicyActionSchema.array().default([]),
      [ProjectPermissionSub.Environments]: GeneralPolicyActionSchema.array().default([]),
      [ProjectPermissionSub.AuditLogs]: AuditLogsPolicyActionSchema.array().default([]),
      [ProjectPermissionSub.Insights]: InsightsPolicyActionSchema.array().default([]),
      [ProjectPermissionSub.IpAllowList]: GeneralPolicyActionSchema.array().default([]),
      [ProjectPermissionSub.CertificateAuthorities]: CertificateAuthorityPolicyActionSchema.extend({
        inverted: z.boolean().optional(),
        conditions: ConditionSchema
      })
        .array()
        .default([]),
      [ProjectPermissionSub.Certificates]: CertificatePolicyActionSchema.extend({
        inverted: z.boolean().optional(),
        conditions: ConditionSchema
      })
        .array()
        .default([]),
      [ProjectPermissionSub.PkiSubscribers]: PkiSubscriberPolicyActionSchema.extend({
        inverted: z.boolean().optional(),
        conditions: ConditionSchema
      })
        .array()
        .default([]),
      [ProjectPermissionSub.PkiAlerts]: GeneralPolicyActionSchema.array().default([]),
      [ProjectPermissionSub.PkiCollections]: GeneralPolicyActionSchema.array().default([]),
      [ProjectPermissionSub.CertificateInventoryViews]: GeneralPolicyActionSchema.array().default(
        []
      ),
      [ProjectPermissionSub.Application]: z
        .object({
          read: z.boolean().optional(),
          list: z.boolean().optional(),
          create: z.boolean().optional()
        })
        .array()
        .default([]),
      [ProjectPermissionSub.PkiDiscovery]: z
        .object({
          read: z.boolean().optional(),
          create: z.boolean().optional(),
          edit: z.boolean().optional(),
          delete: z.boolean().optional(),
          "run-scan": z.boolean().optional()
        })
        .array()
        .default([]),
      [ProjectPermissionSub.PkiCertificateInstallations]: z
        .object({
          read: z.boolean().optional(),
          edit: z.boolean().optional(),
          delete: z.boolean().optional()
        })
        .array()
        .default([]),
      [ProjectPermissionSub.CodeSigners]: z
        .object({
          read: z.boolean().optional(),
          create: z.boolean().optional(),
          edit: z.boolean().optional(),
          delete: z.boolean().optional(),
          sign: z.boolean().optional()
        })
        .array()
        .default([]),
      [ProjectPermissionSub.CertificateTemplates]: PkiTemplatePolicyActionSchema.extend({
        inverted: z.boolean().optional(),
        conditions: ConditionSchema
      })
        .array()
        .default([]),
      [ProjectPermissionSub.CertificateProfiles]: CertificateProfilePolicyActionSchema.extend({
        inverted: z.boolean().optional(),
        conditions: ConditionSchema
      })
        .array()
        .default([]),
      [ProjectPermissionSub.CertificatePolicies]: CertificatePolicyPolicyActionSchema.extend({
        inverted: z.boolean().optional(),
        conditions: ConditionSchema
      })
        .array()
        .default([]),
      [ProjectPermissionSub.SecretApproval]: ApprovalPolicyActionSchema.array().default([]),
      [ProjectPermissionSub.SecretRollback]: SecretRollbackPolicyActionSchema.array().default([]),
      [ProjectPermissionSub.Project]: WorkspacePolicyActionSchema.array().default([]),
      [ProjectPermissionSub.Tags]: GeneralPolicyActionSchema.array().default([]),
      [ProjectPermissionSub.SecretRotation]: SecretRotationPolicyActionSchema.extend({
        inverted: z.boolean().optional(),
        conditions: ConditionSchema
      })
        .array()
        .default([]),
      [ProjectPermissionSub.Kms]: GeneralPolicyActionSchema.array().default([]),
      [ProjectPermissionSub.Cmek]: CmekPolicyActionSchema.array().default([]),
      [ProjectPermissionSub.Kmip]: KmipPolicyActionSchema.array().default([]),
      [ProjectPermissionSub.SecretScanningDataSources]:
        SecretScanningDataSourcePolicyActionSchema.array().default([]),
      [ProjectPermissionSub.SecretScanningFindings]:
        SecretScanningFindingPolicyActionSchema.array().default([]),
      [ProjectPermissionSub.SecretScanningConfigs]:
        SecretScanningConfigPolicyActionSchema.array().default([]),
      [ProjectPermissionSub.SecretEventSubscriptions]: SecretEventsPolicyActionSchema.extend({
        conditions: ConditionSchema
      })
        .array()
        .default([]),
      [ProjectPermissionSub.ApprovalRequests]: ApprovalRequestPolicyActionSchema.array().default(
        []
      ),
      [ProjectPermissionSub.ApprovalRequestGrants]:
        ApprovalRequestGrantPolicyActionSchema.array().default([]),
      [ProjectPermissionSub.AgentVaultAccessBundles]:
        AgentVaultAccessBundlePolicyActionSchema.array().default([]),
      [ProjectPermissionSub.AgentVaultSessions]:
        AgentVaultSessionPolicyActionSchema.array().default([]),
      [ProjectPermissionSub.AgentVaultProxies]: AgentVaultProxyPolicyActionSchema.array().default(
        []
      ),
      [ProjectPermissionSub.AgentVaultSkills]: AgentVaultSkillPolicyActionSchema.array().default(
        []
      ),
      [ProjectPermissionSub.AgentVaultVariables]:
        AgentVaultVariablePolicyActionSchema.array().default([]),
      [ProjectPermissionSub.AgentVaultHooks]: AgentVaultHookPolicyActionSchema.array().default([]),
      [ProjectPermissionSub.IacRuns]: IacRunsPolicyActionSchema.array().default([]),
      [ProjectPermissionSub.IacVariables]: IacVariablesPolicyActionSchema.array().default([]),
      [ProjectPermissionSub.IacState]: IacStatePolicyActionSchema.array().default([]),
      [ProjectPermissionSub.IacSettings]: IacSettingsPolicyActionSchema.array().default([]),
      [ProjectPermissionSub.ProjectFolderGrant]: ProjectFolderGrantPolicyActionSchema.extend({
        inverted: z.boolean().optional(),
        conditions: ConditionSchema
      })
        .array()
        .default([]),
      [ProjectPermissionSub.SecretApprovalRequest]:
        SecretApprovalRequestPolicyActionSchema.array().default([])
    })
    .partial()
    .optional()
    .superRefine((permissions, ctx) => {
      if (!permissions) return;

      const NON_ACTION_KEYS = new Set(["conditions", "inverted"]);

      Object.entries(permissions).forEach(([subject, rules]) => {
        if (!Array.isArray(rules)) return;
        rules.forEach((rule, ruleIndex) => {
          if (!rule || typeof rule !== "object") return;
          const hasAction = Object.entries(rule).some(
            ([key, value]) => !NON_ACTION_KEYS.has(key) && value === true
          );
          if (!hasAction) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: "At least one action is required",
              path: [subject, ruleIndex, "actionRequired"]
            });
          }
        });
      });
    })
});

export type TFormSchema = z.infer<typeof projectRoleFormSchema>;

type TConditionalFields =
  | ProjectPermissionSub.Secrets
  | ProjectPermissionSub.SecretFolders
  | ProjectPermissionSub.SecretImports
  | ProjectPermissionSub.DynamicSecrets
  | ProjectPermissionSub.PkiSubscribers
  | ProjectPermissionSub.CertificateTemplates
  | ProjectPermissionSub.CertificateAuthorities
  | ProjectPermissionSub.Certificates
  | ProjectPermissionSub.CertificateProfiles
  | ProjectPermissionSub.CertificatePolicies
  | ProjectPermissionSub.SecretRotation
  | ProjectPermissionSub.Identity
  | ProjectPermissionSub.SecretSyncs
  | ProjectPermissionSub.PkiSyncs
  | ProjectPermissionSub.SecretEventSubscriptions
  | ProjectPermissionSub.AppConnections
  | ProjectPermissionSub.Member
  | ProjectPermissionSub.Groups
  | ProjectPermissionSub.Commits
  | ProjectPermissionSub.HoneyTokens
  | ProjectPermissionSub.ProxiedServices
  | ProjectPermissionSub.ProjectFolderGrant;

export const isConditionalSubjects = (
  subject: ProjectPermissionSub
): subject is TConditionalFields =>
  subject === (ProjectPermissionSub.Secrets as const) ||
  subject === ProjectPermissionSub.DynamicSecrets ||
  subject === ProjectPermissionSub.SecretImports ||
  subject === ProjectPermissionSub.SecretFolders ||
  subject === ProjectPermissionSub.Identity ||
  subject === ProjectPermissionSub.SecretRotation ||
  subject === ProjectPermissionSub.PkiSubscribers ||
  subject === ProjectPermissionSub.CertificateTemplates ||
  subject === ProjectPermissionSub.CertificateAuthorities ||
  subject === ProjectPermissionSub.Certificates ||
  subject === ProjectPermissionSub.CertificateProfiles ||
  subject === ProjectPermissionSub.CertificatePolicies ||
  subject === ProjectPermissionSub.SecretSyncs ||
  subject === ProjectPermissionSub.PkiSyncs ||
  subject === ProjectPermissionSub.SecretEventSubscriptions ||
  subject === ProjectPermissionSub.AppConnections ||
  subject === ProjectPermissionSub.Member ||
  subject === ProjectPermissionSub.Groups ||
  subject === ProjectPermissionSub.Commits ||
  subject === ProjectPermissionSub.HoneyTokens ||
  subject === ProjectPermissionSub.ProxiedServices ||
  subject === ProjectPermissionSub.ProjectFolderGrant;

const CONDITION_DISPLAY_ORDER = [
  "userEmail",
  "identityId",
  "groupName",
  "assignableRole",
  "assignableSubject",
  "assignableAction",
  "environment",
  "secretPath",
  "secretName",
  "secretTags",
  "metadataKey",
  "metadataValue"
];

const sortConditionsByDisplayOrder = (
  conditions: z.infer<typeof ConditionSchema>
): z.infer<typeof ConditionSchema> => {
  return [...conditions].sort((a, b) => {
    const indexA = CONDITION_DISPLAY_ORDER.indexOf(a.lhs);
    const indexB = CONDITION_DISPLAY_ORDER.indexOf(b.lhs);
    const orderA = indexA === -1 ? CONDITION_DISPLAY_ORDER.length : indexA;
    const orderB = indexB === -1 ? CONDITION_DISPLAY_ORDER.length : indexB;
    return orderA - orderB;
  });
};

export const convertCaslConditionToFormOperator = (caslConditions: TPermissionCondition) => {
  const formConditions: z.infer<typeof ConditionSchema> = [];
  Object.entries(caslConditions).forEach(([type, condition]) => {
    if (typeof condition === "string") {
      formConditions.push({
        operator: PermissionConditionOperators.$EQ,
        lhs: type,
        rhs: condition
      });
    } else {
      Object.keys(condition).forEach((conditionOperator) => {
        const rhs = condition[conditionOperator as PermissionConditionOperators];
        if (Array.isArray(rhs) || typeof rhs === "string") {
          formConditions.push({
            operator: conditionOperator,
            lhs: type,
            rhs: typeof rhs === "string" ? rhs : rhs.join(",")
          });
        } else if (
          conditionOperator === PermissionConditionOperators.$ELEMENTMATCH &&
          type === "metadata"
        ) {
          const deepKeyCondition = rhs.key;
          if (deepKeyCondition) {
            if (typeof deepKeyCondition === "string") {
              formConditions.push({
                operator: PermissionConditionOperators.$EQ,
                lhs: "metadataKey",
                rhs: deepKeyCondition
              });
            } else {
              Object.keys(deepKeyCondition).forEach((keyOperator) => {
                const deepRhs = deepKeyCondition?.[keyOperator as PermissionConditionOperators];
                if (deepRhs && (Array.isArray(deepRhs) || typeof deepRhs === "string")) {
                  formConditions.push({
                    operator: keyOperator,
                    lhs: "metadataKey",
                    rhs: typeof deepRhs === "string" ? deepRhs : deepRhs.join(",")
                  });
                }
              });
            }
          }
          const deepValueCondition = rhs.value;
          if (deepValueCondition) {
            if (typeof deepValueCondition === "string") {
              formConditions.push({
                operator: PermissionConditionOperators.$EQ,
                lhs: "metadataValue",
                rhs: deepValueCondition
              });
            } else {
              Object.keys(deepValueCondition).forEach((keyOperator) => {
                const deepRhs = deepValueCondition?.[keyOperator as PermissionConditionOperators];
                if (deepRhs && (Array.isArray(deepRhs) || typeof deepRhs === "string")) {
                  formConditions.push({
                    operator: keyOperator,
                    lhs: "metadataValue",
                    rhs: typeof deepRhs === "string" ? deepRhs : deepRhs.join(",")
                  });
                }
              });
            }
          }
        }
      });
    }
  });
  return sortConditionsByDisplayOrder(formConditions);
};

// convert role permission to form compatible data structure
// Subjects whose rules carry no conditions, so each action maps straight onto a checkbox.
const AGENT_VAULT_FORM_SUBJECTS = new Set<ProjectPermissionSub>([
  ProjectPermissionSub.AgentVaultAccessBundles,
  ProjectPermissionSub.AgentVaultHooks,
  ProjectPermissionSub.AgentVaultSessions,
  ProjectPermissionSub.AgentVaultProxies,
  ProjectPermissionSub.AgentVaultSkills,
  ProjectPermissionSub.AgentVaultVariables,
  ProjectPermissionSub.IacRuns,
  ProjectPermissionSub.IacVariables,
  ProjectPermissionSub.IacState,
  ProjectPermissionSub.IacSettings
]);

export const rolePermission2Form = (permissions: TProjectPermission[] = []) => {
  const formVal: Partial<TFormSchema["permissions"]> = {};

  permissions.forEach((permission) => {
    const { subject: caslSub, action, conditions, inverted } = permission;
    const subject = (typeof caslSub === "string" ? caslSub : caslSub[0]) as ProjectPermissionSub;
    if (!action.length) return;

    if (
      [
        ProjectPermissionSub.Secrets,
        ProjectPermissionSub.DynamicSecrets,
        ProjectPermissionSub.SecretFolders,
        ProjectPermissionSub.SecretImports,
        ProjectPermissionSub.Role,
        ProjectPermissionSub.Integrations,
        ProjectPermissionSub.Webhooks,
        ProjectPermissionSub.ServiceTokens,
        ProjectPermissionSub.HoneyTokens,
        ProjectPermissionSub.ProxiedServices,
        ProjectPermissionSub.Settings,
        ProjectPermissionSub.Environments,
        ProjectPermissionSub.AuditLogs,
        ProjectPermissionSub.IpAllowList,
        ProjectPermissionSub.CertificateAuthorities,
        ProjectPermissionSub.PkiAlerts,
        ProjectPermissionSub.Identity,
        ProjectPermissionSub.Member,
        ProjectPermissionSub.Groups,
        ProjectPermissionSub.PkiCollections,
        ProjectPermissionSub.CertificateInventoryViews,
        ProjectPermissionSub.Tags,
        ProjectPermissionSub.SecretRotation,
        ProjectPermissionSub.Kms,
        ProjectPermissionSub.SecretSyncs,
        ProjectPermissionSub.SecretValidationRules,
        ProjectPermissionSub.PkiSyncs,
        ProjectPermissionSub.SecretEventSubscriptions,
        ProjectPermissionSub.AppConnections,
        ProjectPermissionSub.HsmConnectors,
        ProjectPermissionSub.Insights,
        ProjectPermissionSub.ProjectFolderGrant
      ].includes(subject)
    ) {
      // from above statement we are sure it won't be undefined
      if (isConditionalSubjects(subject)) {
        if (!formVal[subject]) formVal[subject] = [];

        if (subject === ProjectPermissionSub.SecretRotation) {
          const canRead = action.includes(ProjectPermissionSecretRotationActions.Read);
          const canReadCredentials = action.includes(
            ProjectPermissionSecretRotationActions.ReadGeneratedCredentials
          );
          const canEdit = action.includes(ProjectPermissionSecretRotationActions.Edit);
          const canDelete = action.includes(ProjectPermissionSecretRotationActions.Delete);
          const canCreate = action.includes(ProjectPermissionSecretRotationActions.Create);
          const canRotate = action.includes(ProjectPermissionSecretRotationActions.RotateSecrets);

          // from above statement we are sure it won't be undefined
          formVal[subject]!.push({
            [ProjectPermissionSecretRotationActions.Read]: canRead,
            [ProjectPermissionSecretRotationActions.ReadGeneratedCredentials]: canReadCredentials,
            [ProjectPermissionSecretRotationActions.Create]: canCreate,
            [ProjectPermissionSecretRotationActions.Edit]: canEdit,
            [ProjectPermissionSecretRotationActions.Delete]: canDelete,
            [ProjectPermissionSecretRotationActions.RotateSecrets]: canRotate,
            conditions: conditions ? convertCaslConditionToFormOperator(conditions) : [],
            inverted
          });
          return;
        }

        if (subject === ProjectPermissionSub.SecretSyncs) {
          const canRead = action.includes(ProjectPermissionSecretSyncActions.Read);
          const canEdit = action.includes(ProjectPermissionSecretSyncActions.Edit);
          const canDelete = action.includes(ProjectPermissionSecretSyncActions.Delete);
          const canCreate = action.includes(ProjectPermissionSecretSyncActions.Create);
          const canSyncSecrets = action.includes(ProjectPermissionSecretSyncActions.SyncSecrets);
          const canImportSecrets = action.includes(
            ProjectPermissionSecretSyncActions.ImportSecrets
          );
          const canRemoveSecrets = action.includes(
            ProjectPermissionSecretSyncActions.RemoveSecrets
          );

          if (!formVal[subject]) formVal[subject] = [{ conditions: [], inverted: false }];

          // from above statement we are sure it won't be undefined
          formVal[subject]!.push({
            [ProjectPermissionSecretSyncActions.Read]: canRead,
            [ProjectPermissionSecretSyncActions.Create]: canCreate,
            [ProjectPermissionSecretSyncActions.Edit]: canEdit,
            [ProjectPermissionSecretSyncActions.Delete]: canDelete,
            [ProjectPermissionSecretSyncActions.SyncSecrets]: canSyncSecrets,
            [ProjectPermissionSecretSyncActions.ImportSecrets]: canImportSecrets,
            [ProjectPermissionSecretSyncActions.RemoveSecrets]: canRemoveSecrets,
            conditions: conditions ? convertCaslConditionToFormOperator(conditions) : [],
            inverted
          });
          return;
        }

        if (subject === ProjectPermissionSub.PkiSyncs) {
          const canRead = action.includes(ProjectPermissionPkiSyncActions.Read);
          const canEdit = action.includes(ProjectPermissionPkiSyncActions.Edit);
          const canDelete = action.includes(ProjectPermissionPkiSyncActions.Delete);
          const canCreate = action.includes(ProjectPermissionPkiSyncActions.Create);
          const canSyncCertificates = action.includes(
            ProjectPermissionPkiSyncActions.SyncCertificates
          );
          const canImportCertificates = action.includes(
            ProjectPermissionPkiSyncActions.ImportCertificates
          );
          const canRemoveCertificates = action.includes(
            ProjectPermissionPkiSyncActions.RemoveCertificates
          );
          const canSetPostSyncCommand = action.includes(
            ProjectPermissionPkiSyncActions.SetPostSyncCommand
          );
          const canSetHealthCheckCommand = action.includes(
            ProjectPermissionPkiSyncActions.SetHealthCheckCommand
          );
          const canSetTargetHost = action.includes(ProjectPermissionPkiSyncActions.SetTargetHost);

          if (!formVal[subject]) formVal[subject] = [{ conditions: [], inverted: false }];

          // from above statement we are sure it won't be undefined
          formVal[subject]!.push({
            [ProjectPermissionPkiSyncActions.Read]: canRead,
            [ProjectPermissionPkiSyncActions.Create]: canCreate,
            [ProjectPermissionPkiSyncActions.Edit]: canEdit,
            [ProjectPermissionPkiSyncActions.Delete]: canDelete,
            [ProjectPermissionPkiSyncActions.SyncCertificates]: canSyncCertificates,
            [ProjectPermissionPkiSyncActions.ImportCertificates]: canImportCertificates,
            [ProjectPermissionPkiSyncActions.RemoveCertificates]: canRemoveCertificates,
            [ProjectPermissionPkiSyncActions.SetPostSyncCommand]: canSetPostSyncCommand,
            [ProjectPermissionPkiSyncActions.SetHealthCheckCommand]: canSetHealthCheckCommand,
            [ProjectPermissionPkiSyncActions.SetTargetHost]: canSetTargetHost,
            conditions: conditions ? convertCaslConditionToFormOperator(conditions) : [],
            inverted
          });
          return;
        }

        if (subject === ProjectPermissionSub.DynamicSecrets) {
          const canRead = action.includes(ProjectPermissionDynamicSecretActions.ReadRootCredential);
          const canEdit = action.includes(ProjectPermissionDynamicSecretActions.EditRootCredential);
          const canDelete = action.includes(
            ProjectPermissionDynamicSecretActions.DeleteRootCredential
          );
          const canCreate = action.includes(
            ProjectPermissionDynamicSecretActions.CreateRootCredential
          );
          const canLease = action.includes(ProjectPermissionDynamicSecretActions.Lease);

          // from above statement we are sure it won't be undefined
          formVal[subject]!.push({
            [ProjectPermissionDynamicSecretActions.ReadRootCredential]: canRead,
            [ProjectPermissionDynamicSecretActions.CreateRootCredential]: canCreate,
            [ProjectPermissionDynamicSecretActions.EditRootCredential]: canEdit,
            [ProjectPermissionDynamicSecretActions.DeleteRootCredential]: canDelete,
            conditions: conditions ? convertCaslConditionToFormOperator(conditions) : [],
            inverted,
            [ProjectPermissionDynamicSecretActions.Lease]: canLease
          });
          return;
        }

        if (subject === ProjectPermissionSub.Secrets) {
          const canDescribeAndReadValue = action.includes(
            ProjectPermissionSecretActions.DescribeAndReadValue
          );
          const canDescribe = action.includes(ProjectPermissionSecretActions.DescribeSecret);
          const canReadValue = action.includes(ProjectPermissionSecretActions.ReadValue);

          const canEdit = action.includes(ProjectPermissionSecretActions.Edit);
          const canDelete = action.includes(ProjectPermissionSecretActions.Delete);
          const canCreate = action.includes(ProjectPermissionSecretActions.Create);
          const canSubscribe = action.includes(ProjectPermissionSecretActions.Subscribe);

          // from above statement we are sure it won't be undefined
          formVal[subject]!.push({
            describeSecret: canDescribe,
            read: canDescribeAndReadValue,
            readValue: canReadValue,
            create: canCreate,
            edit: canEdit,
            delete: canDelete,
            subscribe: canSubscribe,
            conditions: conditions ? convertCaslConditionToFormOperator(conditions) : [],
            inverted
          });

          return;
        }

        if (subject === ProjectPermissionSub.SecretEventSubscriptions) {
          const canSubscribeCreate = action.includes(
            ProjectPermissionSecretEventActions.SubscribeToCreationEvents
          );
          const canSubscribeUpdate = action.includes(
            ProjectPermissionSecretEventActions.SubscribeToUpdateEvents
          );
          const canSubscribeDelete = action.includes(
            ProjectPermissionSecretEventActions.SubscribeToDeletionEvents
          );
          const canSubscribeImportMutations = action.includes(
            ProjectPermissionSecretEventActions.SubscribeToImportMutationEvents
          );

          // from above statement we are sure it won't be undefined
          formVal[subject]!.push({
            "subscribe-to-creation-events": canSubscribeCreate,
            "subscribe-to-deletion-events": canSubscribeDelete,
            "subscribe-to-update-events": canSubscribeUpdate,
            "subscribe-to-import-mutation-events": canSubscribeImportMutations,
            conditions: conditions ? convertCaslConditionToFormOperator(conditions) : []
          });

          return;
        }

        if (subject === ProjectPermissionSub.AppConnections) {
          const canCreate = action.includes(ProjectPermissionAppConnectionActions.Create);
          const canRead = action.includes(ProjectPermissionAppConnectionActions.Read);
          const canEdit = action.includes(ProjectPermissionAppConnectionActions.Edit);
          const canDelete = action.includes(ProjectPermissionAppConnectionActions.Delete);
          const canConnect = action.includes(ProjectPermissionAppConnectionActions.Connect);
          const canRotateCredentials = action.includes(
            ProjectPermissionAppConnectionActions.RotateCredentials
          );

          // from above statement we are sure it won't be undefined
          formVal[subject]!.push({
            [ProjectPermissionAppConnectionActions.Read]: canRead,
            [ProjectPermissionAppConnectionActions.Create]: canCreate,
            [ProjectPermissionAppConnectionActions.Edit]: canEdit,
            [ProjectPermissionAppConnectionActions.Delete]: canDelete,
            [ProjectPermissionAppConnectionActions.Connect]: canConnect,
            [ProjectPermissionAppConnectionActions.RotateCredentials]: canRotateCredentials,
            conditions: conditions ? convertCaslConditionToFormOperator(conditions) : [],
            inverted
          });

          return;
        }

        if (subject === ProjectPermissionSub.Identity) {
          const canRead = action.includes(ProjectPermissionIdentityActions.Read);
          const canCreate = action.includes(ProjectPermissionIdentityActions.Create);
          const canEdit = action.includes(ProjectPermissionIdentityActions.Edit);
          const canDelete = action.includes(ProjectPermissionIdentityActions.Delete);
          const canGrantPrivileges = action.includes(
            ProjectPermissionIdentityActions.GrantPrivileges
          );
          const canAssignRole = action.includes(ProjectPermissionIdentityActions.AssignRole);
          const canAssignAdditionalPrivileges = action.includes(
            ProjectPermissionIdentityActions.AssignAdditionalPrivileges
          );
          const canAssumePrivileges = action.includes(
            ProjectPermissionIdentityActions.AssumePrivileges
          );
          const canRevokeAuth = action.includes(ProjectPermissionIdentityActions.RevokeAuth);
          const canEditAuth = action.includes(ProjectPermissionIdentityActions.EditAuth);
          const canCreateToken = action.includes(ProjectPermissionIdentityActions.CreateToken);
          const canGetToken = action.includes(ProjectPermissionIdentityActions.GetToken);
          const canDeleteToken = action.includes(ProjectPermissionIdentityActions.DeleteToken);

          // from above statement we are sure it won't be undefined
          formVal[subject]!.push({
            [ProjectPermissionIdentityActions.Read]: canRead,
            [ProjectPermissionIdentityActions.Create]: canCreate,
            [ProjectPermissionIdentityActions.Edit]: canEdit,
            [ProjectPermissionIdentityActions.Delete]: canDelete,
            [ProjectPermissionIdentityActions.GrantPrivileges]: canGrantPrivileges,
            [ProjectPermissionIdentityActions.AssignRole]: canAssignRole,
            [ProjectPermissionIdentityActions.AssignAdditionalPrivileges]:
              canAssignAdditionalPrivileges,
            [ProjectPermissionIdentityActions.AssumePrivileges]: canAssumePrivileges,
            [ProjectPermissionIdentityActions.RevokeAuth]: canRevokeAuth,
            [ProjectPermissionIdentityActions.EditAuth]: canEditAuth,
            [ProjectPermissionIdentityActions.CreateToken]: canCreateToken,
            [ProjectPermissionIdentityActions.GetToken]: canGetToken,
            [ProjectPermissionIdentityActions.DeleteToken]: canDeleteToken,
            conditions: conditions ? convertCaslConditionToFormOperator(conditions) : [],
            inverted
          });

          return;
        }

        if (subject === ProjectPermissionSub.CertificateAuthorities) {
          const canRead = action.includes(ProjectPermissionCertificateAuthorityActions.Read);
          const canCreate = action.includes(ProjectPermissionCertificateAuthorityActions.Create);
          const canEdit = action.includes(ProjectPermissionCertificateAuthorityActions.Edit);
          const canDelete = action.includes(ProjectPermissionCertificateAuthorityActions.Delete);
          const canIssue = action.includes(
            ProjectPermissionCertificateAuthorityActions.IssueCACertificate
          );
          const canSignIntermediate = action.includes(
            ProjectPermissionCertificateAuthorityActions.SignIntermediate
          );

          // from above statement we are sure it won't be undefined
          formVal[subject]!.push({
            [ProjectPermissionCertificateAuthorityActions.Read]: canRead,
            [ProjectPermissionCertificateAuthorityActions.Create]: canCreate,
            [ProjectPermissionCertificateAuthorityActions.Edit]: canEdit,
            [ProjectPermissionCertificateAuthorityActions.Delete]: canDelete,
            [ProjectPermissionCertificateAuthorityActions.IssueCACertificate]: canIssue,
            [ProjectPermissionCertificateAuthorityActions.SignIntermediate]: canSignIntermediate,
            conditions: conditions ? convertCaslConditionToFormOperator(conditions) : [],
            inverted
          });

          return;
        }

        if (subject === ProjectPermissionSub.Member) {
          const canRead = action.includes(ProjectPermissionMemberActions.Read);
          const canCreate = action.includes(ProjectPermissionMemberActions.Create);
          const canEdit = action.includes(ProjectPermissionMemberActions.Edit);
          const canDelete = action.includes(ProjectPermissionMemberActions.Delete);
          const canGrantPrivileges = action.includes(
            ProjectPermissionMemberActions.GrantPrivileges
          );
          const canAssignRole = action.includes(ProjectPermissionMemberActions.AssignRole);
          const canAssignAdditionalPrivileges = action.includes(
            ProjectPermissionMemberActions.AssignAdditionalPrivileges
          );
          const canAssumePrivileges = action.includes(
            ProjectPermissionMemberActions.AssumePrivileges
          );

          formVal[subject]!.push({
            [ProjectPermissionMemberActions.Read]: canRead,
            [ProjectPermissionMemberActions.Create]: canCreate,
            [ProjectPermissionMemberActions.Edit]: canEdit,
            [ProjectPermissionMemberActions.Delete]: canDelete,
            [ProjectPermissionMemberActions.GrantPrivileges]: canGrantPrivileges,
            [ProjectPermissionMemberActions.AssignRole]: canAssignRole,
            [ProjectPermissionMemberActions.AssignAdditionalPrivileges]:
              canAssignAdditionalPrivileges,
            [ProjectPermissionMemberActions.AssumePrivileges]: canAssumePrivileges,
            conditions: conditions ? convertCaslConditionToFormOperator(conditions) : [],
            inverted
          });

          return;
        }

        if (subject === ProjectPermissionSub.Groups) {
          const canRead = action.includes(ProjectPermissionGroupActions.Read);
          const canCreate = action.includes(ProjectPermissionGroupActions.Create);
          const canEdit = action.includes(ProjectPermissionGroupActions.Edit);
          const canDelete = action.includes(ProjectPermissionGroupActions.Delete);
          const canGrantPrivileges = action.includes(ProjectPermissionGroupActions.GrantPrivileges);
          const canAssignRole = action.includes(ProjectPermissionGroupActions.AssignRole);

          formVal[subject]!.push({
            [ProjectPermissionGroupActions.Read]: canRead,
            [ProjectPermissionGroupActions.Create]: canCreate,
            [ProjectPermissionGroupActions.Edit]: canEdit,
            [ProjectPermissionGroupActions.Delete]: canDelete,
            [ProjectPermissionGroupActions.GrantPrivileges]: canGrantPrivileges,
            [ProjectPermissionGroupActions.AssignRole]: canAssignRole,
            conditions: conditions ? convertCaslConditionToFormOperator(conditions) : [],
            inverted
          });

          return;
        }

        if (subject === ProjectPermissionSub.HoneyTokens) {
          formVal[subject]!.push({
            [ProjectPermissionHoneyTokenActions.Read]: action.includes(
              ProjectPermissionHoneyTokenActions.Read
            ),
            [ProjectPermissionHoneyTokenActions.ReadCredentials]: action.includes(
              ProjectPermissionHoneyTokenActions.ReadCredentials
            ),
            [ProjectPermissionHoneyTokenActions.Create]: action.includes(
              ProjectPermissionHoneyTokenActions.Create
            ),
            [ProjectPermissionHoneyTokenActions.Edit]: action.includes(
              ProjectPermissionHoneyTokenActions.Edit
            ),
            [ProjectPermissionHoneyTokenActions.Reset]: action.includes(
              ProjectPermissionHoneyTokenActions.Reset
            ),
            [ProjectPermissionHoneyTokenActions.Revoke]: action.includes(
              ProjectPermissionHoneyTokenActions.Revoke
            ),
            conditions: conditions ? convertCaslConditionToFormOperator(conditions) : [],
            inverted
          });
          return;
        }

        if (subject === ProjectPermissionSub.ProxiedServices) {
          formVal[subject]!.push({
            [ProjectPermissionProxiedServiceActions.Read]: action.includes(
              ProjectPermissionProxiedServiceActions.Read
            ),
            [ProjectPermissionProxiedServiceActions.Create]: action.includes(
              ProjectPermissionProxiedServiceActions.Create
            ),
            [ProjectPermissionProxiedServiceActions.Edit]: action.includes(
              ProjectPermissionProxiedServiceActions.Edit
            ),
            [ProjectPermissionProxiedServiceActions.Delete]: action.includes(
              ProjectPermissionProxiedServiceActions.Delete
            ),
            [ProjectPermissionProxiedServiceActions.Proxy]: action.includes(
              ProjectPermissionProxiedServiceActions.Proxy
            ),
            [ProjectPermissionProxiedServiceActions.ReportUsage]: action.includes(
              ProjectPermissionProxiedServiceActions.ReportUsage
            ),
            conditions: conditions ? convertCaslConditionToFormOperator(conditions) : [],
            inverted
          });
          return;
        }

        if (subject === ProjectPermissionSub.ProjectFolderGrant) {
          formVal[subject]!.push({
            [ProjectPermissionProjectFolderGrantActions.ReadGrant]: action.includes(
              ProjectPermissionProjectFolderGrantActions.ReadGrant
            ),
            [ProjectPermissionProjectFolderGrantActions.CreateGrant]: action.includes(
              ProjectPermissionProjectFolderGrantActions.CreateGrant
            ),
            [ProjectPermissionProjectFolderGrantActions.RevokeGrant]: action.includes(
              ProjectPermissionProjectFolderGrantActions.RevokeGrant
            ),
            conditions: conditions ? convertCaslConditionToFormOperator(conditions) : [],
            inverted
          });
          return;
        }

        if (subject === ProjectPermissionSub.SecretFolders) {
          const canManageAccess = action.includes(
            ProjectPermissionSecretFolderActions.ManageAccess
          );
          const canReadFolder = action.includes(ProjectPermissionActions.Read);
          const canEditFolder = action.includes(ProjectPermissionActions.Edit);
          const canDeleteFolder = action.includes(ProjectPermissionActions.Delete);
          const canCreateFolder = action.includes(ProjectPermissionActions.Create);

          // remove this condition later
          // keeping when old routes create permission with folder read
          if (
            canReadFolder &&
            !canEditFolder &&
            !canDeleteFolder &&
            !canCreateFolder &&
            !canManageAccess
          ) {
            return;
          }

          formVal[subject]!.push({
            read: canReadFolder,
            create: canCreateFolder,
            edit: canEditFolder,
            delete: canDeleteFolder,
            [ProjectPermissionSecretFolderActions.ManageAccess]: canManageAccess,
            conditions: conditions ? convertCaslConditionToFormOperator(conditions) : [],
            inverted
          });
          return;
        }

        // for other subjects
        const canRead = action.includes(ProjectPermissionActions.Read);
        const canEdit = action.includes(ProjectPermissionActions.Edit);
        const canDelete = action.includes(ProjectPermissionActions.Delete);
        const canCreate = action.includes(ProjectPermissionActions.Create);

        formVal[subject]!.push({
          read: canRead,
          create: canCreate,
          edit: canEdit,
          delete: canDelete,
          conditions: conditions ? convertCaslConditionToFormOperator(conditions) : [],
          inverted
        });
        return;
      }

      const canRead = action.includes(ProjectPermissionActions.Read);
      const canEdit = action.includes(ProjectPermissionActions.Edit);
      const canDelete = action.includes(ProjectPermissionActions.Delete);
      const canCreate = action.includes(ProjectPermissionActions.Create);

      if (!formVal[subject]) {
        formVal[subject] = [{ conditions: [] }];
      }
      if (canRead) formVal[subject as ProjectPermissionSub.Role]![0].read = true;
      if (canEdit) formVal[subject as ProjectPermissionSub.Role]![0].edit = true;
      if (canCreate) formVal[subject as ProjectPermissionSub.Role]![0].create = true;
      if (canDelete) formVal[subject as ProjectPermissionSub.Role]![0].delete = true;
      return;
    }

    if (subject === ProjectPermissionSub.Certificates) {
      const canRead = action.includes(ProjectPermissionCertificateActions.Read);
      const canEdit = action.includes(ProjectPermissionCertificateActions.Edit);
      const canDelete = action.includes(ProjectPermissionCertificateActions.Delete);
      const canCreate = action.includes(ProjectPermissionCertificateActions.Create);
      const canImport = action.includes(ProjectPermissionCertificateActions.Import);
      const canReadPrivateKey = action.includes(ProjectPermissionCertificateActions.ReadPrivateKey);

      if (!formVal[subject]) formVal[subject] = [];

      // from above statement we are sure it won't be undefined
      formVal[subject]!.push({
        [ProjectPermissionCertificateActions.Read]: canRead,
        [ProjectPermissionCertificateActions.Edit]: canEdit,
        [ProjectPermissionCertificateActions.Create]: canCreate,
        [ProjectPermissionCertificateActions.Delete]: canDelete,
        [ProjectPermissionCertificateActions.ReadPrivateKey]: canReadPrivateKey,
        [ProjectPermissionCertificateActions.Import]: canImport,
        conditions: conditions ? convertCaslConditionToFormOperator(conditions) : [],
        inverted
      });
      return;
    }

    if (subject === ProjectPermissionSub.HsmConnectors) {
      const canRead = action.includes(ProjectPermissionHsmConnectorActions.Read);
      const canCreate = action.includes(ProjectPermissionHsmConnectorActions.Create);
      const canEdit = action.includes(ProjectPermissionHsmConnectorActions.Edit);
      const canDelete = action.includes(ProjectPermissionHsmConnectorActions.Delete);
      const canTest = action.includes(ProjectPermissionHsmConnectorActions.Test);
      const canAttach = action.includes(ProjectPermissionHsmConnectorActions.Attach);

      if (!formVal[subject]) formVal[subject] = [{}];

      if (canRead) formVal[subject]![0][ProjectPermissionHsmConnectorActions.Read] = true;
      if (canCreate) formVal[subject]![0][ProjectPermissionHsmConnectorActions.Create] = true;
      if (canEdit) formVal[subject]![0][ProjectPermissionHsmConnectorActions.Edit] = true;
      if (canDelete) formVal[subject]![0][ProjectPermissionHsmConnectorActions.Delete] = true;
      if (canTest) formVal[subject]![0][ProjectPermissionHsmConnectorActions.Test] = true;
      if (canAttach) formVal[subject]![0][ProjectPermissionHsmConnectorActions.Attach] = true;
      return;
    }

    if (subject === ProjectPermissionSub.Application) {
      const canRead = action.includes(ProjectPermissionApplicationActions.Read);
      const canList = action.includes(ProjectPermissionApplicationActions.List);
      const canCreate = action.includes(ProjectPermissionApplicationActions.Create);

      if (!formVal[subject]) formVal[subject] = [{}];

      if (canRead) formVal[subject]![0][ProjectPermissionApplicationActions.Read] = true;
      if (canList) formVal[subject]![0][ProjectPermissionApplicationActions.List] = true;
      if (canCreate) formVal[subject]![0][ProjectPermissionApplicationActions.Create] = true;
      return;
    }

    if (subject === ProjectPermissionSub.PkiDiscovery) {
      const canRead = action.includes(ProjectPermissionPkiDiscoveryActions.Read);
      const canCreate = action.includes(ProjectPermissionPkiDiscoveryActions.Create);
      const canEdit = action.includes(ProjectPermissionPkiDiscoveryActions.Edit);
      const canDelete = action.includes(ProjectPermissionPkiDiscoveryActions.Delete);
      const canRunScan = action.includes(ProjectPermissionPkiDiscoveryActions.RunScan);

      if (!formVal[subject]) formVal[subject] = [{}];

      if (canRead) formVal[subject]![0][ProjectPermissionPkiDiscoveryActions.Read] = true;
      if (canCreate) formVal[subject]![0][ProjectPermissionPkiDiscoveryActions.Create] = true;
      if (canEdit) formVal[subject]![0][ProjectPermissionPkiDiscoveryActions.Edit] = true;
      if (canDelete) formVal[subject]![0][ProjectPermissionPkiDiscoveryActions.Delete] = true;
      if (canRunScan) formVal[subject]![0][ProjectPermissionPkiDiscoveryActions.RunScan] = true;
      return;
    }

    if (subject === ProjectPermissionSub.PkiCertificateInstallations) {
      const canRead = action.includes(ProjectPermissionPkiCertificateInstallationActions.Read);
      const canEdit = action.includes(ProjectPermissionPkiCertificateInstallationActions.Edit);
      const canDelete = action.includes(ProjectPermissionPkiCertificateInstallationActions.Delete);

      if (!formVal[subject]) formVal[subject] = [{}];

      if (canRead)
        formVal[subject]![0][ProjectPermissionPkiCertificateInstallationActions.Read] = true;
      if (canEdit)
        formVal[subject]![0][ProjectPermissionPkiCertificateInstallationActions.Edit] = true;
      if (canDelete)
        formVal[subject]![0][ProjectPermissionPkiCertificateInstallationActions.Delete] = true;
      return;
    }

    if (subject === ProjectPermissionSub.CodeSigners) {
      const canRead = action.includes(ProjectPermissionCodeSigningActions.Read);
      const canCreate = action.includes(ProjectPermissionCodeSigningActions.Create);
      const canEdit = action.includes(ProjectPermissionCodeSigningActions.Edit);
      const canDelete = action.includes(ProjectPermissionCodeSigningActions.Delete);
      const canSign = action.includes(ProjectPermissionCodeSigningActions.Sign);

      if (!formVal[subject]) formVal[subject] = [{}];

      if (canRead) formVal[subject]![0][ProjectPermissionCodeSigningActions.Read] = true;
      if (canCreate) formVal[subject]![0][ProjectPermissionCodeSigningActions.Create] = true;
      if (canEdit) formVal[subject]![0][ProjectPermissionCodeSigningActions.Edit] = true;
      if (canDelete) formVal[subject]![0][ProjectPermissionCodeSigningActions.Delete] = true;
      if (canSign) formVal[subject]![0][ProjectPermissionCodeSigningActions.Sign] = true;
      return;
    }

    if (subject === ProjectPermissionSub.Project) {
      const canEdit = action.includes(ProjectPermissionActions.Edit);
      const canDelete = action.includes(ProjectPermissionActions.Delete);
      if (!formVal[subject]) formVal[subject] = [{}];

      // from above statement we are sure it won't be undefined
      if (canEdit) formVal[subject as ProjectPermissionSub.Project]![0].edit = true;
      if (canDelete) formVal[subject as ProjectPermissionSub.Project]![0].delete = true;
      return;
    }

    if (subject === ProjectPermissionSub.SecretApproval) {
      const canCreate = action.includes(ProjectPermissionActions.Create);
      const canDelete = action.includes(ProjectPermissionActions.Delete);
      const canEdit = action.includes(ProjectPermissionActions.Edit);
      const canRead = action.includes(ProjectPermissionActions.Read);

      if (!formVal[subject]) formVal[subject] = [{}];

      // Map actions to the keys defined in ApprovalPolicyActionSchema
      if (canCreate) formVal[subject]![0][ProjectPermissionActions.Create] = true;
      if (canDelete) formVal[subject]![0][ProjectPermissionActions.Delete] = true;
      if (canEdit) formVal[subject]![0][ProjectPermissionActions.Edit] = true;
      if (canRead) formVal[subject]![0][ProjectPermissionActions.Read] = true;
      return;
    }

    if (subject === ProjectPermissionSub.SecretRollback) {
      const canRead = action.includes(ProjectPermissionActions.Read);
      const canCreate = action.includes(ProjectPermissionActions.Create);
      if (!formVal[subject]) formVal[subject] = [{}];

      // from above statement we are sure it won't be undefined
      if (canRead) formVal[subject as ProjectPermissionSub.Member]![0].read = true;
      if (canCreate) formVal[subject as ProjectPermissionSub.Member]![0].create = true;
      return;
    }

    if (subject === ProjectPermissionSub.Cmek) {
      const canRead = action.includes(ProjectPermissionCmekActions.Read);
      const canEdit = action.includes(ProjectPermissionCmekActions.Edit);
      const canDelete = action.includes(ProjectPermissionCmekActions.Delete);
      const canCreate = action.includes(ProjectPermissionCmekActions.Create);
      const canEncrypt = action.includes(ProjectPermissionCmekActions.Encrypt);
      const canDecrypt = action.includes(ProjectPermissionCmekActions.Decrypt);
      const canSign = action.includes(ProjectPermissionCmekActions.Sign);
      const canVerify = action.includes(ProjectPermissionCmekActions.Verify);
      const canGenerateMac = action.includes(ProjectPermissionCmekActions.GenerateMac);
      const canVerifyMac = action.includes(ProjectPermissionCmekActions.VerifyMac);
      const canRotate = action.includes(ProjectPermissionCmekActions.Rotate);
      const canExportPrivateKey = action.includes(ProjectPermissionCmekActions.ExportPrivateKey);
      const canPublishPublicKey = action.includes(ProjectPermissionCmekActions.PublishPublicKey);

      if (!formVal[subject]) formVal[subject] = [{}];

      // from above statement we are sure it won't be undefined
      if (canRead) formVal[subject]![0][ProjectPermissionCmekActions.Read] = true;
      if (canEdit) formVal[subject]![0][ProjectPermissionCmekActions.Edit] = true;
      if (canCreate) formVal[subject]![0][ProjectPermissionCmekActions.Create] = true;
      if (canDelete) formVal[subject]![0][ProjectPermissionCmekActions.Delete] = true;
      if (canEncrypt) formVal[subject]![0][ProjectPermissionCmekActions.Encrypt] = true;
      if (canDecrypt) formVal[subject]![0][ProjectPermissionCmekActions.Decrypt] = true;
      if (canSign) formVal[subject]![0][ProjectPermissionCmekActions.Sign] = true;
      if (canVerify) formVal[subject]![0][ProjectPermissionCmekActions.Verify] = true;
      if (canGenerateMac) formVal[subject]![0][ProjectPermissionCmekActions.GenerateMac] = true;
      if (canVerifyMac) formVal[subject]![0][ProjectPermissionCmekActions.VerifyMac] = true;
      if (canRotate) formVal[subject]![0][ProjectPermissionCmekActions.Rotate] = true;
      if (canExportPrivateKey)
        formVal[subject]![0][ProjectPermissionCmekActions.ExportPrivateKey] = true;
      if (canPublishPublicKey)
        formVal[subject]![0][ProjectPermissionCmekActions.PublishPublicKey] = true;
      return;
    }

    if (subject === ProjectPermissionSub.Kmip) {
      const canReadClients = action.includes(ProjectPermissionKmipActions.ReadClients);
      const canEditClients = action.includes(ProjectPermissionKmipActions.UpdateClients);
      const canDeleteClients = action.includes(ProjectPermissionKmipActions.DeleteClients);
      const canCreateClients = action.includes(ProjectPermissionKmipActions.CreateClients);
      const canGenerateClientCerts = action.includes(
        ProjectPermissionKmipActions.GenerateClientCertificates
      );

      if (!formVal[subject]) formVal[subject] = [{}];

      // from above statement we are sure it won't be undefined
      if (canReadClients) formVal[subject]![0][ProjectPermissionKmipActions.ReadClients] = true;
      if (canEditClients) formVal[subject]![0][ProjectPermissionKmipActions.UpdateClients] = true;
      if (canCreateClients) formVal[subject]![0][ProjectPermissionKmipActions.CreateClients] = true;
      if (canDeleteClients) formVal[subject]![0][ProjectPermissionKmipActions.DeleteClients] = true;
      if (canGenerateClientCerts)
        formVal[subject]![0][ProjectPermissionKmipActions.GenerateClientCertificates] = true;

      return;
    }

    if (subject === ProjectPermissionSub.SecretScanningDataSources) {
      const canRead = action.includes(ProjectPermissionSecretScanningDataSourceActions.Read);
      const canEdit = action.includes(ProjectPermissionSecretScanningDataSourceActions.Edit);
      const canDelete = action.includes(ProjectPermissionSecretScanningDataSourceActions.Delete);
      const canCreate = action.includes(ProjectPermissionSecretScanningDataSourceActions.Create);
      const canReadScans = action.includes(
        ProjectPermissionSecretScanningDataSourceActions.ReadScans
      );
      const canReadResources = action.includes(
        ProjectPermissionSecretScanningDataSourceActions.ReadResources
      );
      const canTriggerScans = action.includes(
        ProjectPermissionSecretScanningDataSourceActions.TriggerScans
      );

      if (!formVal[subject]) formVal[subject] = [{}];

      // from above statement we are sure it won't be undefined
      if (canRead)
        formVal[subject]![0][ProjectPermissionSecretScanningDataSourceActions.Read] = true;
      if (canEdit)
        formVal[subject]![0][ProjectPermissionSecretScanningDataSourceActions.Edit] = true;
      if (canCreate)
        formVal[subject]![0][ProjectPermissionSecretScanningDataSourceActions.Create] = true;
      if (canDelete)
        formVal[subject]![0][ProjectPermissionSecretScanningDataSourceActions.Delete] = true;
      if (canReadScans)
        formVal[subject]![0][ProjectPermissionSecretScanningDataSourceActions.ReadScans] = true;
      if (canReadResources)
        formVal[subject]![0][ProjectPermissionSecretScanningDataSourceActions.ReadResources] = true;
      if (canTriggerScans)
        formVal[subject]![0][ProjectPermissionSecretScanningDataSourceActions.TriggerScans] = true;

      return;
    }

    if (subject === ProjectPermissionSub.SecretScanningFindings) {
      const canRead = action.includes(ProjectPermissionSecretScanningFindingActions.Read);
      const canUpdate = action.includes(ProjectPermissionSecretScanningFindingActions.Update);

      if (!formVal[subject]) formVal[subject] = [{}];

      // from above statement we are sure it won't be undefined
      if (canRead) formVal[subject]![0][ProjectPermissionSecretScanningFindingActions.Read] = true;
      if (canUpdate)
        formVal[subject]![0][ProjectPermissionSecretScanningFindingActions.Update] = true;

      return;
    }

    if (subject === ProjectPermissionSub.SecretScanningConfigs) {
      const canRead = action.includes(ProjectPermissionSecretScanningConfigActions.Read);
      const canUpdate = action.includes(ProjectPermissionSecretScanningConfigActions.Update);

      if (!formVal[subject]) formVal[subject] = [{}];

      // from above statement we are sure it won't be undefined
      if (canRead) formVal[subject]![0][ProjectPermissionSecretScanningConfigActions.Read] = true;
      if (canUpdate)
        formVal[subject]![0][ProjectPermissionSecretScanningConfigActions.Update] = true;

      return;
    }

    if (subject === ProjectPermissionSub.Commits) {
      const canRead = action.includes(ProjectPermissionCommitsActions.Read);
      const canPerformRollback = action.includes(ProjectPermissionCommitsActions.PerformRollback);

      if (!formVal[subject]) formVal[subject] = [];
      formVal[subject]!.push({
        [ProjectPermissionCommitsActions.Read]: canRead,
        [ProjectPermissionCommitsActions.PerformRollback]: canPerformRollback,
        conditions: conditions ? convertCaslConditionToFormOperator(conditions) : [],
        inverted
      });
      return;
    }

    if (subject === ProjectPermissionSub.PkiSubscribers) {
      if (!formVal[subject]) formVal[subject] = [];

      formVal[subject]!.push({
        [ProjectPermissionPkiSubscriberActions.Edit]: action.includes(
          ProjectPermissionPkiSubscriberActions.Edit
        ),
        [ProjectPermissionPkiSubscriberActions.Delete]: action.includes(
          ProjectPermissionPkiSubscriberActions.Delete
        ),
        [ProjectPermissionPkiSubscriberActions.Create]: action.includes(
          ProjectPermissionPkiSubscriberActions.Create
        ),
        [ProjectPermissionPkiSubscriberActions.Read]: action.includes(
          ProjectPermissionPkiSubscriberActions.Read
        ),
        [ProjectPermissionPkiSubscriberActions.ListCerts]: action.includes(
          ProjectPermissionPkiSubscriberActions.ListCerts
        ),
        conditions: conditions ? convertCaslConditionToFormOperator(conditions) : [],
        inverted
      });
      return;
    }

    if (subject === ProjectPermissionSub.CertificateTemplates) {
      if (!formVal[subject]) formVal[subject] = [];

      formVal[subject]!.push({
        [ProjectPermissionPkiTemplateActions.Edit]: action.includes(
          ProjectPermissionPkiTemplateActions.Edit
        ),
        [ProjectPermissionPkiTemplateActions.Delete]: action.includes(
          ProjectPermissionPkiTemplateActions.Delete
        ),
        [ProjectPermissionPkiTemplateActions.Create]: action.includes(
          ProjectPermissionPkiTemplateActions.Create
        ),
        [ProjectPermissionPkiTemplateActions.Read]: action.includes(
          ProjectPermissionPkiTemplateActions.Read
        ),
        [ProjectPermissionPkiTemplateActions.ListCerts]: action.includes(
          ProjectPermissionPkiTemplateActions.ListCerts
        ),
        conditions: conditions ? convertCaslConditionToFormOperator(conditions) : [],
        inverted
      });

      return;
    }
    if (subject === ProjectPermissionSub.CertificateProfiles) {
      if (!formVal[subject]) formVal[subject] = [];

      formVal[subject]!.push({
        [ProjectPermissionCertificateProfileActions.Edit]: action.includes(
          ProjectPermissionCertificateProfileActions.Edit
        ),
        [ProjectPermissionCertificateProfileActions.Delete]: action.includes(
          ProjectPermissionCertificateProfileActions.Delete
        ),
        [ProjectPermissionCertificateProfileActions.Create]: action.includes(
          ProjectPermissionCertificateProfileActions.Create
        ),
        [ProjectPermissionCertificateProfileActions.Read]: action.includes(
          ProjectPermissionCertificateProfileActions.Read
        ),
        [ProjectPermissionCertificateProfileActions.IssueCert]: action.includes(
          ProjectPermissionCertificateProfileActions.IssueCert
        ),
        [ProjectPermissionCertificateProfileActions.RevealAcmeEabSecret]: action.includes(
          ProjectPermissionCertificateProfileActions.RevealAcmeEabSecret
        ),
        [ProjectPermissionCertificateProfileActions.RotateAcmeEabSecret]: action.includes(
          ProjectPermissionCertificateProfileActions.RotateAcmeEabSecret
        ),
        conditions: conditions ? convertCaslConditionToFormOperator(conditions) : [],
        inverted
      });

      return;
    }

    if (subject === ProjectPermissionSub.CertificatePolicies) {
      if (!formVal[subject]) formVal[subject] = [];

      formVal[subject]!.push({
        [ProjectPermissionCertificatePolicyActions.Edit]: action.includes(
          ProjectPermissionCertificatePolicyActions.Edit
        ),
        [ProjectPermissionCertificatePolicyActions.Delete]: action.includes(
          ProjectPermissionCertificatePolicyActions.Delete
        ),
        [ProjectPermissionCertificatePolicyActions.Create]: action.includes(
          ProjectPermissionCertificatePolicyActions.Create
        ),
        [ProjectPermissionCertificatePolicyActions.Read]: action.includes(
          ProjectPermissionCertificatePolicyActions.Read
        ),
        conditions: conditions ? convertCaslConditionToFormOperator(conditions) : [],
        inverted
      });

      return;
    }

    if (subject === ProjectPermissionSub.ApprovalRequests) {
      const canRead = action.includes(ProjectPermissionApprovalRequestActions.Read);
      const canCreate = action.includes(ProjectPermissionApprovalRequestActions.Create);

      if (!formVal[subject]) formVal[subject] = [{}];

      if (canRead) formVal[subject]![0][ProjectPermissionApprovalRequestActions.Read] = true;
      if (canCreate) formVal[subject]![0][ProjectPermissionApprovalRequestActions.Create] = true;
    }

    if (subject === ProjectPermissionSub.ApprovalRequestGrants) {
      const canRead = action.includes(ProjectPermissionApprovalRequestGrantActions.Read);
      const canRevoke = action.includes(ProjectPermissionApprovalRequestGrantActions.Revoke);

      if (!formVal[subject]) formVal[subject] = [{}];

      if (canRead) formVal[subject]![0][ProjectPermissionApprovalRequestGrantActions.Read] = true;
      if (canRevoke)
        formVal[subject]![0][ProjectPermissionApprovalRequestGrantActions.Revoke] = true;
    }

    if (subject === ProjectPermissionSub.SecretApprovalRequest) {
      const canRead = action.includes(ProjectPermissionSecretApprovalRequestActions.Read);

      if (!formVal[subject]) formVal[subject] = [{}];

      if (canRead) formVal[subject]![0][ProjectPermissionSecretApprovalRequestActions.Read] = true;
    }

    if (AGENT_VAULT_FORM_SUBJECTS.has(subject)) {
      const agentVaultForm = formVal as Record<string, Record<string, boolean>[]>;
      agentVaultForm[subject] ??= [];
      const rules = agentVaultForm[subject];
      const ruleFor = (isForbid: boolean) => {
        let rule = rules.find((el) => Boolean(el.inverted) === isForbid);
        if (!rule) {
          rule = isForbid ? { inverted: true } : {};
          rules.push(rule);
        }
        return rule;
      };
      // These rules carry no conditions, so a later rule overrides an earlier one outright. A denial stays a Forbid
      // rule of its own: dropping it on save would hand the action back to a member allowed it by another role.
      [action].flat().forEach((value) => {
        ruleFor(Boolean(inverted))[value] = true;
        const overridden = rules.find((el) => Boolean(el.inverted) !== Boolean(inverted));
        if (overridden) delete overridden[value];
      });
      agentVaultForm[subject] = rules.filter((el) =>
        Object.keys(el).some((key) => key !== "inverted")
      );
    }
  });

  return formVal;
};

export const convertFormOperatorToCaslCondition = (
  conditions: { lhs: string; rhs: string; operator: string }[]
) => {
  const caslCondition: Record<string, Partial<TPermissionConditionOperators>> = {};

  const metadataKeyCondition = conditions.find((condition) => condition.lhs === "metadataKey");
  const metadataValueCondition = conditions.find((condition) => condition.lhs === "metadataValue");

  if (metadataKeyCondition || metadataValueCondition) {
    caslCondition.metadata = {
      [PermissionConditionOperators.$ELEMENTMATCH]: {}
    };

    if (metadataKeyCondition) {
      const operator = metadataKeyCondition.operator as PermissionConditionOperators;
      caslCondition.metadata[PermissionConditionOperators.$ELEMENTMATCH]!.key = {
        [metadataKeyCondition.operator]: [
          PermissionConditionOperators.$IN,
          PermissionConditionOperators.$ALL
        ].includes(operator)
          ? metadataKeyCondition.rhs.split(",")
          : metadataKeyCondition.rhs
      };
    }

    if (metadataValueCondition) {
      const operator = metadataValueCondition.operator as PermissionConditionOperators;
      caslCondition.metadata[PermissionConditionOperators.$ELEMENTMATCH]!.value = {
        [metadataValueCondition.operator]: [
          PermissionConditionOperators.$IN,
          PermissionConditionOperators.$ALL
        ].includes(operator)
          ? metadataValueCondition.rhs.split(",")
          : metadataValueCondition.rhs
      };
    }
  }

  conditions.forEach((el) => {
    // these are special fields and handled above
    if (el.lhs === "metadataKey" || el.lhs === "metadataValue") {
      return;
    }
    if (!caslCondition[el.lhs]) caslCondition[el.lhs] = {};
    if (
      el.operator === PermissionConditionOperators.$IN ||
      el.operator === PermissionConditionOperators.$ALL
    ) {
      caslCondition[el.lhs][el.operator] = el.rhs.split(",");
    } else {
      caslCondition[el.lhs][
        el.operator as Exclude<
          PermissionConditionOperators,
          | PermissionConditionOperators.$ALL
          | PermissionConditionOperators.$IN
          | PermissionConditionOperators.$ELEMENTMATCH
        >
      ] = el.rhs;
    }
  });
  return caslCondition;
};

export const formRolePermission2API = (formVal: TFormSchema["permissions"]) => {
  const permissions: TProjectPermission[] = [];
  // other than workspace everything else follows same
  // if in future there is a different follow the above on how workspace is done
  Object.entries(formVal || {}).forEach(([subject, rules]) => {
    (rules ?? []).forEach((actions) => {
      const caslActions = Object.keys(actions).filter(
        (el) => actions?.[el as keyof typeof actions] && el !== "conditions" && el !== "inverted"
      );

      const caslConditions =
        "conditions" in actions
          ? convertFormOperatorToCaslCondition(
              actions.conditions as { lhs: string; rhs: string; operator: string }[]
            )
          : undefined;

      permissions.push({
        action: caslActions,
        subject,
        inverted: (actions as { inverted?: boolean })?.inverted,
        conditions: caslConditions
      });
    });
  });
  return permissions;
};

export const EXCLUDED_PERMISSION_SUBS = [ProjectPermissionSub.SecretRollback];

export type TProjectPermissionObject = {
  [K in ProjectPermissionSub]: {
    title: string;
    description: string;
    actions: {
      label: string;
      description: string;
      value: keyof Omit<
        NonNullable<NonNullable<TFormSchema["permissions"]>[K]>[number],
        "conditions" | "inverted"
      >;
      allowedConditions?: string[];
    }[];
  };
};

export const PROJECT_PERMISSION_OBJECT: TProjectPermissionObject = {
  [ProjectPermissionSub.Secrets]: {
    title: "密钥",
    description: "管理项目环境中的密钥值、元数据和访问权限",
    actions: [
      {
        label: "读取（旧版）",
        description:
          "这是一个旧版操作，未来将被移除。请改用“描述密钥”和“读取值”。",
        value: ProjectPermissionSecretActions.DescribeAndReadValue
      },
      {
        label: "描述密钥",
        description:
          "查看密钥元数据（名称、标签、访问洞察等），但不显示实际密钥值",
        value: ProjectPermissionSecretActions.DescribeSecret
      },
      {
        label: "读取值",
        description: "访问并查看实际密钥值",
        value: ProjectPermissionSecretActions.ReadValue
      },
      {
        label: "修改",
        description: "编辑现有密钥及其值",
        value: ProjectPermissionSecretActions.Edit
      },
      {
        label: "移除",
        description: "从项目中删除密钥",
        value: ProjectPermissionSecretActions.Delete
      },
      {
        label: "创建",
        description: "在项目中创建新密钥",
        value: ProjectPermissionSecretActions.Create
      }
    ]
  },
  [ProjectPermissionSub.SecretFolders]: {
    title: "密钥文件夹",
    description: "将密钥组织为分层文件夹结构",
    actions: [
      { label: "创建", value: "create", description: "创建新文件夹以整理密钥" },
      { label: "修改", value: "edit", description: "重命名或修改文件夹属性" },
      { label: "移除", value: "delete", description: "删除文件夹及其内容" }
    ]
  },
  [ProjectPermissionSub.SecretImports]: {
    title: "密钥导入",
    description: "从其他环境或项目导入并引用密钥",
    actions: [
      { label: "读取", value: "read", description: "查看从其他项目导入的密钥" },
      { label: "创建", value: "create", description: "设置新的密钥导入" },
      { label: "修改", value: "edit", description: "更改导入配置" },
      { label: "移除", value: "delete", description: "移除密钥导入" }
    ]
  },
  [ProjectPermissionSub.DynamicSecrets]: {
    title: "动态密钥",
    description: "为数据库和服务配置自动轮换凭据",
    actions: [
      {
        label: "读取根凭据",
        value: ProjectPermissionDynamicSecretActions.ReadRootCredential,
        description: "查看用于生成动态密钥的根凭据"
      },
      {
        label: "创建根凭据",
        value: ProjectPermissionDynamicSecretActions.CreateRootCredential,
        description: "为动态密钥配置新的根凭据"
      },
      {
        label: "修改根凭据",
        value: ProjectPermissionDynamicSecretActions.EditRootCredential,
        description: "更新现有根凭据配置"
      },
      {
        label: "移除根凭据",
        value: ProjectPermissionDynamicSecretActions.DeleteRootCredential,
        description: "删除根凭据配置"
      },
      {
        label: "管理租约",
        value: ProjectPermissionDynamicSecretActions.Lease,
        description: "创建并吊销动态密钥租约"
      }
    ]
  },
  [ProjectPermissionSub.Cmek]: {
    title: "KMS",
    description: "管理加密密钥和加密操作",
    actions: [
      {
        label: "读取",
        value: ProjectPermissionCmekActions.Read,
        description: "查看 KMS 密钥及其元数据"
      },
      {
        label: "创建",
        value: ProjectPermissionCmekActions.Create,
        description: "创建新的 KMS 加密密钥"
      },
      {
        label: "修改",
        value: ProjectPermissionCmekActions.Edit,
        description: "更新 KMS 密钥配置"
      },
      {
        label: "移除",
        value: ProjectPermissionCmekActions.Delete,
        description: "删除 KMS 密钥"
      },
      {
        label: "加密",
        value: ProjectPermissionCmekActions.Encrypt,
        description: "使用 KMS 密钥加密数据"
      },
      {
        label: "解密",
        value: ProjectPermissionCmekActions.Decrypt,
        description: "使用 KMS 密钥解密数据"
      },
      {
        label: "签名",
        value: ProjectPermissionCmekActions.Sign,
        description: "使用 KMS 密钥创建加密签名"
      },
      {
        label: "验证",
        value: ProjectPermissionCmekActions.Verify,
        description: "使用 KMS 密钥验证签名"
      },
      {
        label: "生成 MAC",
        value: ProjectPermissionCmekActions.GenerateMac,
        description: "使用 KMS 密钥生成 MAC"
      },
      {
        label: "验证 MAC",
        value: ProjectPermissionCmekActions.VerifyMac,
        description: "使用 KMS 密钥验证 MAC"
      },
      {
        label: "轮换",
        value: ProjectPermissionCmekActions.Rotate,
        description: "轮换 KMS 密钥材料"
      },
      {
        label: "导出私钥",
        value: ProjectPermissionCmekActions.ExportPrivateKey,
        description: "从 KMS 导出私钥（敏感操作）"
      },
      {
        label: "发布公钥",
        value: ProjectPermissionCmekActions.PublishPublicKey,
        description: "在无需认证的 JWKS URL 上发布签名验证密钥的公钥"
      }
    ]
  },
  [ProjectPermissionSub.Kms]: {
    title: "项目 KMS 配置",
    description: "为项目配置密钥管理系统设置",
    actions: [
      {
        label: "修改",
        value: "edit",
        description: "更改项目的 KMS 配置设置"
      }
    ]
  },
  [ProjectPermissionSub.Integrations]: {
    title: "原生集成",
    description: "将密钥连接到第三方服务和平台",
    actions: [
      { label: "读取", value: "read", description: "查看已配置的集成" },
      {
        label: "创建",
        value: "create",
        description: "设置与外部服务的新集成"
      },
      { label: "修改", value: "edit", description: "更新集成配置" },
      { label: "移除", value: "delete", description: "删除集成" }
    ]
  },
  [ProjectPermissionSub.Project]: {
    title: "项目",
    description: "管理项目设置、详细信息和生命周期",
    actions: [
      {
        label: "更新项目详情",
        value: "edit",
        description: "修改项目名称、描述和设置"
      },
      {
        label: "删除项目",
        value: "delete",
        description: "永久删除整个项目"
      }
    ]
  },
  [ProjectPermissionSub.Role]: {
    title: "角色",
    description: "定义并配置自定义权限角色",
    actions: [
      { label: "读取", value: "read", description: "查看角色及其权限" },
      { label: "创建", value: "create", description: "创建新的自定义角色" },
      { label: "修改", value: "edit", description: "更新角色权限和策略" },
      { label: "移除", value: "delete", description: "删除自定义角色" }
    ]
  },
  [ProjectPermissionSub.Member]: {
    title: "用户管理",
    description: "管理项目成员的访问权限和角色分配",
    actions: [
      {
        label: "读取",
        value: ProjectPermissionMemberActions.Read,
        description: "查看项目成员及其角色"
      },
      {
        label: "添加",
        value: ProjectPermissionMemberActions.Create,
        description: "邀请新用户加入项目"
      },
      {
        label: "修改",
        value: ProjectPermissionMemberActions.Edit,
        description: "更改用户角色和权限"
      },
      {
        label: "移除",
        value: ProjectPermissionMemberActions.Delete,
        description: "从项目中移除用户"
      },
      {
        label: "授予权限（旧版）",
        value: ProjectPermissionMemberActions.GrantPrivileges,
        description:
          "旧版操作，会无条件合并角色分配与额外权限授予。请改用“分配角色”和“分配额外权限”。"
      },
      {
        label: "分配角色",
        value: ProjectPermissionMemberActions.AssignRole,
        description: "为项目成员分配或更新角色"
      },
      {
        label: "分配额外权限",
        value: ProjectPermissionMemberActions.AssignAdditionalPrivileges,
        description: "向项目成员授予额外特权"
      },
      {
        label: "临时提权",
        value: ProjectPermissionMemberActions.AssumePrivileges,
        description: "临时获取其他用户的权限"
      }
    ]
  },
  [ProjectPermissionSub.Identity]: {
    title: "机器身份管理",
    description: "管理机器身份及其对密钥的访问权限",
    actions: [
      {
        label: "读取",
        value: ProjectPermissionIdentityActions.Read,
        description: "查看机器身份及其配置"
      },
      {
        label: "添加",
        value: ProjectPermissionIdentityActions.Create,
        description: "创建用于自动化的新机器身份"
      },
      {
        label: "修改",
        value: ProjectPermissionIdentityActions.Edit,
        description: "更新机器身份设置"
      },
      {
        label: "移除",
        value: ProjectPermissionIdentityActions.Delete,
        description: "删除机器身份"
      },
      {
        label: "授予权限（旧版）",
        value: ProjectPermissionIdentityActions.GrantPrivileges,
        description:
          "旧版操作，会无条件合并角色分配与额外权限授予。请改用“分配角色”和“分配额外权限”。"
      },
      {
        label: "分配角色",
        value: ProjectPermissionIdentityActions.AssignRole,
        description: "为机器身份分配或更新角色"
      },
      {
        label: "分配额外权限",
        value: ProjectPermissionIdentityActions.AssignAdditionalPrivileges,
        description: "向机器身份授予额外特权"
      },
      {
        label: "临时提权",
        value: ProjectPermissionIdentityActions.AssumePrivileges,
        description: "临时获取其他身份的权限"
      },
      {
        label: "吊销认证",
        value: ProjectPermissionIdentityActions.RevokeAuth,
        description: "撤销机器身份的认证"
      },
      {
        label: "配置身份验证方式",
        value: ProjectPermissionIdentityActions.EditAuth,
        description: "为机器身份添加或更新身份验证方式"
      },
      {
        label: "创建令牌",
        value: ProjectPermissionIdentityActions.CreateToken,
        description: "为机器身份生成访问令牌"
      },
      {
        label: "获取令牌",
        value: ProjectPermissionIdentityActions.GetToken,
        description: "查看现有访问令牌"
      },
      {
        label: "删除令牌",
        value: ProjectPermissionIdentityActions.DeleteToken,
        description: "撤销访问令牌"
      }
    ]
  },
  [ProjectPermissionSub.Groups]: {
    title: "用户组管理",
    description: "将用户组织到用户组中以便批量管理权限",
    actions: [
      {
        label: "读取",
        value: ProjectPermissionGroupActions.Read,
        description: "查看用户组及其成员"
      },
      {
        label: "创建",
        value: ProjectPermissionGroupActions.Create,
        description: "创建新用户组"
      },
      {
        label: "修改",
        value: ProjectPermissionGroupActions.Edit,
        description: "更新用户组成员关系与设置"
      },
      {
        label: "移除",
        value: ProjectPermissionGroupActions.Delete,
        description: "删除用户组"
      },
      {
        label: "授予权限（旧版）",
        value: ProjectPermissionGroupActions.GrantPrivileges,
        description: "旧版操作，请改用“分配角色”。"
      },
      {
        label: "分配角色",
        value: ProjectPermissionGroupActions.AssignRole,
        description: "为用户组分配项目角色"
      }
    ]
  },
  [ProjectPermissionSub.Webhooks]: {
    title: "Webhooks",
    description: "为密钥事件配置自动通知",
    actions: [
      { label: "读取", value: "read", description: "查看已配置的 Webhook" },
      {
        label: "创建",
        value: "create",
        description: "设置用于事件通知的新 Webhook"
      },
      { label: "修改", value: "edit", description: "更新 Webhook 配置和触发器" },
      { label: "移除", value: "delete", description: "删除 Webhook" }
    ]
  },
  [ProjectPermissionSub.ServiceTokens]: {
    title: "服务令牌",
    description: "创建并管理用于编程访问的令牌",
    actions: [
      { label: "读取", value: "read", description: "查看服务令牌" },
      {
        label: "创建",
        value: "create",
        description: "生成用于 API 访问的新服务令牌"
      },
      { label: "修改", value: "edit", description: "更新服务令牌配置" },
      { label: "移除", value: "delete", description: "吊销服务令牌" }
    ]
  },
  [ProjectPermissionSub.HoneyTokens]: {
    title: "蜜罐令牌",
    description: "创建和管理蜜罐令牌及触发的事件",
    actions: [
      {
        label: "读取",
        value: ProjectPermissionHoneyTokenActions.Read,
        description: "查看蜜罐令牌和事件"
      },
      {
        label: "读取凭据",
        value: ProjectPermissionHoneyTokenActions.ReadCredentials,
        description: "显示蜜罐令牌凭据"
      },
      {
        label: "创建",
        value: ProjectPermissionHoneyTokenActions.Create,
        description: "创建蜜罐令牌"
      },
      {
        label: "修改",
        value: ProjectPermissionHoneyTokenActions.Edit,
        description: "更新蜜罐令牌元数据和映射"
      },
      {
        label: "重置",
        value: ProjectPermissionHoneyTokenActions.Reset,
        description: "重置已触发的蜜罐令牌"
      },
      {
        label: "撤销",
        value: ProjectPermissionHoneyTokenActions.Revoke,
        description: "吊销蜜罐令牌和凭据"
      }
    ]
  },
  [ProjectPermissionSub.AgentVaultAccessBundles]: {
    title: "访问包",
    description: "管理代理可访问的目标以及谁可以访问它",
    actions: [
      {
        label: "读取",
        value: ProjectPermissionAgentVaultAccessBundleActions.Read,
        description: "查看访问包及其连接"
      },
      {
        label: "创建",
        value: ProjectPermissionAgentVaultAccessBundleActions.Create,
        description: "创建访问包并添加连接"
      },
      {
        label: "修改",
        value: ProjectPermissionAgentVaultAccessBundleActions.Edit,
        description: "更新访问包及其凭据"
      },
      {
        label: "移除",
        value: ProjectPermissionAgentVaultAccessBundleActions.Delete,
        description: "删除访问包"
      },
      {
        label: "管理成员",
        value: ProjectPermissionAgentVaultAccessBundleActions.ManageMembers,
        description: "授予和撤销对捆绑包的访问权限"
      }
    ]
  },
  [ProjectPermissionSub.AgentVaultSessions]: {
    title: "会话",
    description: "签发并吊销代理运行所使用的令牌",
    actions: [
      {
        label: "读取",
        value: ProjectPermissionAgentVaultSessionActions.Read,
        description: "查看您自己的会话"
      },
      {
        label: "创建",
        value: ProjectPermissionAgentVaultSessionActions.Create,
        description: "为您可访问的访问包签发会话"
      },
      {
        label: "编辑",
        value: ProjectPermissionAgentVaultSessionActions.Edit,
        description: "更改您自己会话的标签"
      },
      {
        label: "撤销",
        value: ProjectPermissionAgentVaultSessionActions.Revoke,
        description: "撤销您自己的会话"
      },
      {
        label: "读取任意",
        value: ProjectPermissionAgentVaultSessionActions.ReadAny,
        description: "查看所有人的会话及其会话日志"
      },
      {
        label: "编辑任意",
        value: ProjectPermissionAgentVaultSessionActions.EditAny,
        description: "更改任何人的会话标签"
      },
      {
        label: "撤销任意",
        value: ProjectPermissionAgentVaultSessionActions.RevokeAny,
        description: "撤销任意用户的会话"
      },
      {
        label: "使用内联服务创建",
        value: ProjectPermissionAgentVaultSessionActions.CreateWithInlineServices,
        description: "发送仅在会话期间有效的服务"
      },
      {
        label: "使用内联技能创建",
        value: ProjectPermissionAgentVaultSessionActions.CreateWithInlineSkills,
        description: "发送仅在会话期间有效的技能"
      }
    ]
  },
  [ProjectPermissionSub.AgentVaultProxies]: {
    title: "代理",
    description: "管理附加凭据的出口代理",
    actions: [
      {
        label: "读取",
        value: ProjectPermissionAgentVaultProxyActions.Read,
        description: "查看代理、其健康状况及证书颁发机构指纹"
      },
      {
        label: "创建",
        value: ProjectPermissionAgentVaultProxyActions.Create,
        description: "注册代理并签发其注册令牌"
      },
      {
        label: "修改",
        value: ProjectPermissionAgentVaultProxyActions.Edit,
        description: "更新代理设置"
      },
      {
        label: "移除",
        value: ProjectPermissionAgentVaultProxyActions.Delete,
        description: "删除代理"
      },
      {
        label: "签发令牌",
        value: ProjectPermissionAgentVaultProxyActions.IssueToken,
        description: "为代理签发替换注册令牌"
      },
      {
        label: "撤销",
        value: ProjectPermissionAgentVaultProxyActions.Revoke,
        description: "撤销代理的访问令牌"
      }
    ]
  },
  [ProjectPermissionSub.AgentVaultSkills]: {
    title: "技能",
    description: "管理访问包向 Agent 交付的技能",
    actions: [
      {
        label: "读取",
        value: ProjectPermissionAgentVaultSkillActions.Read,
        description: "查看技能、其版本与文件"
      },
      {
        label: "创建",
        value: ProjectPermissionAgentVaultSkillActions.Create,
        description: "添加技能"
      },
      {
        label: "修改",
        value: ProjectPermissionAgentVaultSkillActions.Edit,
        description: "发布和恢复技能版本"
      },
      {
        label: "移除",
        value: ProjectPermissionAgentVaultSkillActions.Delete,
        description: "删除技能"
      }
    ]
  },
  [ProjectPermissionSub.AgentVaultVariables]: {
    title: "变量",
    description: "管理服务可以使用的全局变量",
    actions: [
      {
        label: "读取",
        value: ProjectPermissionAgentVaultVariableActions.Read,
        description: "查看全局变量及使用它们的服务"
      },
      {
        label: "创建",
        value: ProjectPermissionAgentVaultVariableActions.Create,
        description: "添加全局变量"
      },
      {
        label: "修改",
        value: ProjectPermissionAgentVaultVariableActions.Edit,
        description: "更改全局变量的键或值"
      },
      {
        label: "移除",
        value: ProjectPermissionAgentVaultVariableActions.Delete,
        description: "删除全局变量"
      },
      {
        label: "读取值",
        value: ProjectPermissionAgentVaultVariableActions.ReadValue,
        description: "显示全局变量的值"
      }
    ]
  },
  [ProjectPermissionSub.IacRuns]: {
    title: "运行",
    description: "规划并应用基础设施变更",
    actions: [
      {
        label: "读取",
        value: ProjectPermissionIacRunActions.Read,
        description: "查看运行记录、执行计划与日志"
      },
      {
        label: "方案",
        value: ProjectPermissionIacRunActions.Plan,
        description: "启动运行和推测计划"
      },
      {
        label: "应用",
        value: ProjectPermissionIacRunActions.Apply,
        description: "确认应用计划或丢弃计划"
      },
      {
        label: "取消",
        value: ProjectPermissionIacRunActions.Cancel,
        description: "取消正在进行的运行"
      }
    ]
  },
  [ProjectPermissionSub.IacVariables]: {
    title: "变量",
    description: "管理传递给运行任务的变量",
    actions: [
      {
        label: "读取",
        value: ProjectPermissionIacVariableActions.Read,
        description: "查看变量（绝不返回敏感值）"
      },
      {
        label: "创建",
        value: ProjectPermissionIacVariableActions.Create,
        description: "添加 Terraform 变量"
      },
      {
        label: "修改",
        value: ProjectPermissionIacVariableActions.Edit,
        description: "更改 Terraform 变量的键、值或设置"
      },
      {
        label: "移除",
        value: ProjectPermissionIacVariableActions.Delete,
        description: "删除 Terraform 变量"
      },
      {
        label: "管理环境变量",
        value: ProjectPermissionIacVariableActions.ManageEnvironment,
        description:
          "添加、修改和删除环境变量。由于这些变量会影响运行的执行内容，此权限还允许成员读取敏感变量和原始状态。"
      }
    ]
  },
  [ProjectPermissionSub.IacState]: {
    title: "状态",
    description: "查看并保护项目状态",
    actions: [
      {
        label: "读取",
        value: ProjectPermissionIacStateActions.Read,
        description: "查看资源、输出及状态版本"
      },
      {
        label: "读取原始状态",
        value: ProjectPermissionIacStateActions.ReadRaw,
        description: "下载原始状态文件，其中可能包含密钥"
      },
      {
        label: "锁定",
        value: ProjectPermissionIacStateActions.Lock,
        description: "锁定项目并释放您自己的锁"
      },
      {
        label: "强制解锁",
        value: ProjectPermissionIacStateActions.ForceUnlock,
        description: "释放由某次运行或其他成员持有的锁，从而终止该次运行"
      },
      {
        label: "导入状态",
        value: ProjectPermissionIacStateActions.Import,
        description: "使用上传的状态文件替换当前状态"
      }
    ]
  },
  [ProjectPermissionSub.IacSettings]: {
    title: "基础设施设置",
    description: "管理引擎、执行器和仓库",
    actions: [
      {
        label: "读取",
        value: ProjectPermissionIacSettingsActions.Read,
        description: "查看引擎、执行器与仓库设置"
      },
      {
        label: "修改",
        value: ProjectPermissionIacSettingsActions.Edit,
        description: "更改引擎、执行器、自动应用和仓库设置"
      }
    ]
  },
  [ProjectPermissionSub.AgentVaultHooks]: {
    title: "钩子",
    description: "管理在服务发送请求前对其进行检查的 Hook",
    actions: [
      {
        label: "读取",
        value: ProjectPermissionAgentVaultHookActions.Read,
        description: "查看 Hook 并在服务上使用"
      },
      {
        label: "创建",
        value: ProjectPermissionAgentVaultHookActions.Create,
        description: "添加钩子"
      },
      {
        label: "修改",
        value: ProjectPermissionAgentVaultHookActions.Edit,
        description: "更改 Hook 的名称、描述、URL 或密钥"
      },
      {
        label: "移除",
        value: ProjectPermissionAgentVaultHookActions.Delete,
        description: "删除钩子"
      }
    ]
  },
  [ProjectPermissionSub.ProxiedServices]: {
    title: "代理服务",
    description: "管理代理服务并通过其路由 Agent 流量",
    actions: [
      {
        label: "读取",
        value: ProjectPermissionProxiedServiceActions.Read,
        description: "查看代理服务"
      },
      {
        label: "创建",
        value: ProjectPermissionProxiedServiceActions.Create,
        description: "创建代理服务"
      },
      {
        label: "修改",
        value: ProjectPermissionProxiedServiceActions.Edit,
        description: "更新代理服务配置"
      },
      {
        label: "移除",
        value: ProjectPermissionProxiedServiceActions.Delete,
        description: "删除代理服务"
      },
      {
        label: "代理",
        value: ProjectPermissionProxiedServiceActions.Proxy,
        description: "通过代理服务路由流量（适用于代理身份）"
      },
      {
        label: "报告用量",
        value: ProjectPermissionProxiedServiceActions.ReportUsage,
        description: "记录被代理服务的最后使用时间戳（用于 Agent 代理）"
      }
    ]
  },
  [ProjectPermissionSub.Settings]: {
    title: "设置",
    description: "配置项目级设置和偏好",
    actions: [
      { label: "读取", value: "read", description: "查看项目设置" },
      { label: "修改", value: "edit", description: "更改项目设置和配置" }
    ]
  },
  [ProjectPermissionSub.SecretValidationRules]: {
    title: "密钥验证规则",
    description: "定义密钥和生成的凭据必须满足的约束条件",
    actions: [
      { label: "读取", value: "read", description: "查看校验规则" },
      { label: "创建", value: "create", description: "添加校验规则" },
      { label: "修改", value: "edit", description: "更改校验规则" },
      { label: "移除", value: "delete", description: "删除校验规则" }
    ]
  },
  [ProjectPermissionSub.Environments]: {
    title: "环境管理",
    description: "创建并管理项目环境",
    actions: [
      { label: "读取", value: "read", description: "查看环境（dev、staging、prod 等）" },
      { label: "创建", value: "create", description: "创建新环境" },
      { label: "修改", value: "edit", description: "更新环境配置" },
      { label: "移除", value: "delete", description: "删除环境" }
    ]
  },
  [ProjectPermissionSub.Commits]: {
    title: "提交记录",
    description: "查看和管理密钥版本历史",
    actions: [
      {
        label: "查看",
        value: ProjectPermissionCommitsActions.Read,
        description: "查看密钥变更历史和提交记录"
      },
      {
        label: "执行回滚",
        value: ProjectPermissionCommitsActions.PerformRollback,
        description: "将密钥回滚到先前的提交"
      }
    ]
  },
  [ProjectPermissionSub.Tags]: {
    title: "标签",
    description: "使用标签整理和分类密钥",
    actions: [
      { label: "读取", value: "read", description: "查看密钥标签" },
      { label: "创建", value: "create", description: "创建用于整理密钥的新标签" },
      { label: "修改", value: "edit", description: "更新标签属性" },
      { label: "移除", value: "delete", description: "删除标签" }
    ]
  },
  [ProjectPermissionSub.AuditLogs]: {
    title: "审计日志",
    description: "查看项目活动和审计追踪，并选择要记录的事件",
    actions: [
      {
        label: "读取",
        value: ProjectPermissionAuditLogsActions.Read,
        description: "查看审计日志和安全事件"
      },
      {
        label: "编辑",
        value: ProjectPermissionAuditLogsActions.Edit,
        description: isInfisicalCloud()
          ? "选择项目要记录的审计日志事件类别"
          : "选择项目要记录的审计日志事件类别以及审计日志的保留时长"
      }
    ]
  },
  [ProjectPermissionSub.Insights]: {
    title: "洞察",
    description: "查看项目分析与洞察仪表盘，并生成报告",
    actions: [
      {
        label: "读取",
        value: ProjectPermissionInsightsActions.Read,
        description:
          "查看密钥访问量、位置、认证方式、日历洞察和报告"
      },
      {
        label: "生成报告",
        value: ProjectPermissionInsightsActions.GenerateReport,
        description: "生成新报告"
      },
      {
        label: "删除报告",
        value: ProjectPermissionInsightsActions.DeleteReport,
        description: "删除报告"
      }
    ]
  },
  [ProjectPermissionSub.IpAllowList]: {
    title: "IP 允许列表",
    description: "按 IP 地址限制项目访问",
    actions: [
      { label: "读取", value: "read", description: "查看 IP 允许列表配置" },
      { label: "创建", value: "create", description: "将 IP 地址添加到允许列表" },
      { label: "修改", value: "edit", description: "更新 IP 允许列表条目" },
      { label: "移除", value: "delete", description: "从允许列表中移除 IP 地址" }
    ]
  },
  [ProjectPermissionSub.CertificateAuthorities]: {
    title: "证书颁发机构",
    description: "管理 PKI 根证书颁发机构和中间证书颁发机构",
    actions: [
      {
        label: "读取",
        value: ProjectPermissionCertificateAuthorityActions.Read,
        description: "查看证书颁发机构及其配置"
      },
      {
        label: "创建",
        value: ProjectPermissionCertificateAuthorityActions.Create,
        description: "创建新的证书颁发机构"
      },
      {
        label: "修改",
        value: ProjectPermissionCertificateAuthorityActions.Edit,
        description: "更新证书颁发机构设置"
      },
      {
        label: "移除",
        value: ProjectPermissionCertificateAuthorityActions.Delete,
        description: "删除证书颁发机构"
      },
      {
        label: "签发 CA 证书",
        value: ProjectPermissionCertificateAuthorityActions.IssueCACertificate,
        description: "从证书颁发机构签发证书"
      },
      {
        label: "签发中间 CA",
        value: ProjectPermissionCertificateAuthorityActions.SignIntermediate,
        description: "签发中间 CA 证书"
      }
    ]
  },
  [ProjectPermissionSub.Certificates]: {
    title: "证书",
    description: "颁发和管理 X.509 证书",
    actions: [
      {
        label: "读取",
        value: ProjectPermissionCertificateActions.Read,
        description: "查看证书及其元数据"
      },
      {
        label: "读取私钥",
        value: ProjectPermissionCertificateActions.ReadPrivateKey,
        description: "访问并查看证书私钥（敏感操作）"
      },
      {
        label: "导入",
        value: ProjectPermissionCertificateActions.Import,
        description: "将现有证书导入系统"
      },
      {
        label: "修改",
        value: ProjectPermissionCertificateActions.Edit,
        description: "更新证书属性"
      },
      {
        label: "移除",
        value: ProjectPermissionCertificateActions.Delete,
        description: "删除证书"
      }
    ]
  },
  [ProjectPermissionSub.CertificateTemplates]: {
    title: "证书模板",
    description: "定义证书签发模板",
    actions: [
      {
        label: "读取",
        value: ProjectPermissionPkiTemplateActions.Read,
        description: "查看证书模板及其配置"
      },
      {
        label: "创建",
        value: ProjectPermissionPkiTemplateActions.Create,
        description: "创建新的证书模板"
      },
      {
        label: "修改",
        value: ProjectPermissionPkiTemplateActions.Edit,
        description: "更新证书模板设置"
      },
      {
        label: "移除",
        value: ProjectPermissionPkiTemplateActions.Delete,
        description: "删除证书模板"
      },
      {
        label: "列出证书",
        value: ProjectPermissionPkiTemplateActions.ListCerts,
        description: "查看从模板签发的证书"
      }
    ]
  },
  [ProjectPermissionSub.CertificateProfiles]: {
    title: "证书配置文件",
    description: "配置证书配置文件设置",
    actions: [
      {
        label: "读取",
        value: ProjectPermissionCertificateProfileActions.Read,
        description: "查看证书配置文件及其配置"
      },
      {
        label: "创建",
        value: ProjectPermissionCertificateProfileActions.Create,
        description: "创建新的证书配置文件"
      },
      {
        label: "修改",
        value: ProjectPermissionCertificateProfileActions.Edit,
        description: "更新证书配置文件设置"
      },
      {
        label: "移除",
        value: ProjectPermissionCertificateProfileActions.Delete,
        description: "删除证书配置文件"
      },
      {
        label: "请求证书",
        value: ProjectPermissionCertificateProfileActions.IssueCert,
        description: "使用配置文件请求新证书"
      }
    ]
  },
  [ProjectPermissionSub.CertificatePolicies]: {
    title: "证书策略",
    description: "定义证书生命周期管理策略",
    actions: [
      {
        label: "读取",
        value: ProjectPermissionCertificatePolicyActions.Read,
        description: "查看证书策略及其规则"
      },
      {
        label: "创建",
        value: ProjectPermissionCertificatePolicyActions.Create,
        description: "创建新的证书策略"
      },
      {
        label: "修改",
        value: ProjectPermissionCertificatePolicyActions.Edit,
        description: "更新证书策略规则"
      },
      {
        label: "移除",
        value: ProjectPermissionCertificatePolicyActions.Delete,
        description: "删除证书策略"
      }
    ]
  },
  [ProjectPermissionSub.Application]: {
    title: "应用",
    description: "管理自行签发证书的服务和工作负载",
    actions: [
      {
        label: "读取",
        value: ProjectPermissionApplicationActions.Read,
        description:
          "查看证书管理器中的所有应用。除非您是该应用的成员，否则其详细信息将保持隐藏"
      },
      {
        label: "列表",
        value: ProjectPermissionApplicationActions.List,
        description: "列出证书管理中的应用"
      },
      {
        label: "创建",
        value: ProjectPermissionApplicationActions.Create,
        description: "创建新应用"
      }
    ]
  },
  [ProjectPermissionSub.PkiSubscribers]: {
    title: "PKI 订阅者",
    description: "管理接收证书的实体",
    actions: [
      {
        label: "读取",
        value: ProjectPermissionPkiSubscriberActions.Read,
        description: "查看 PKI 订阅者及其详情"
      },
      {
        label: "创建",
        value: ProjectPermissionPkiSubscriberActions.Create,
        description: "注册新 PKI 订阅者"
      },
      {
        label: "修改",
        value: ProjectPermissionPkiSubscriberActions.Edit,
        description: "更新订阅者配置"
      },
      {
        label: "移除",
        value: ProjectPermissionPkiSubscriberActions.Delete,
        description: "移除 PKI 订阅者"
      },
      {
        label: "列出证书",
        value: ProjectPermissionPkiSubscriberActions.ListCerts,
        description: "查看与订阅者关联的证书"
      }
    ]
  },
  [ProjectPermissionSub.PkiCollections]: {
    title: "PKI 集合",
    description: "将证书整理到集合中",
    actions: [
      { label: "读取", value: "read", description: "查看 PKI 集合" },
      { label: "创建", value: "create", description: "创建新的证书集合" },
      { label: "修改", value: "edit", description: "更新集合属性" },
      { label: "移除", value: "delete", description: "删除 PKI 集合" }
    ]
  },
  [ProjectPermissionSub.PkiAlerts]: {
    title: "PKI 告警",
    description: "配置证书过期与续期告警",
    actions: [
      { label: "读取", value: "read", description: "查看 PKI 告警与通知" },
      { label: "创建", value: "create", description: "配置新的证书过期告警" },
      { label: "修改", value: "edit", description: "更新告警配置" },
      { label: "移除", value: "delete", description: "删除 PKI 告警" }
    ]
  },
  [ProjectPermissionSub.CertificateInventoryViews]: {
    title: "清单视图",
    description: "管理已保存的证书清单视图和筛选器",
    actions: [
      { label: "读取", value: "read", description: "查看已保存的清单视图" },
      { label: "创建", value: "create", description: "创建新的资产清单视图" },
      { label: "修改", value: "edit", description: "更新清单视图并切换共享状态" },
      { label: "移除", value: "delete", description: "删除资产清单视图" }
    ]
  },
  [ProjectPermissionSub.SecretApproval]: {
    title: "审批策略",
    description: "为密钥变更和访问请求定义审批工作流",
    actions: [
      {
        label: "读取",
        value: ProjectPermissionActions.Read,
        description: "查看审批策略"
      },
      {
        label: "创建",
        value: ProjectPermissionActions.Create,
        description: "创建新的审批策略"
      },
      {
        label: "修改",
        value: ProjectPermissionActions.Edit,
        description: "更新审批策略规则"
      },
      {
        label: "移除",
        value: ProjectPermissionActions.Delete,
        description: "删除审批策略"
      }
    ]
  },
  [ProjectPermissionSub.SecretRotation]: {
    title: "密钥轮换",
    description: "配置自动密钥轮换策略",
    actions: [
      {
        label: "读取配置",
        value: ProjectPermissionSecretRotationActions.Read,
        description: "查看密钥轮换配置"
      },
      {
        label: "读取生成的凭据",
        value: ProjectPermissionSecretRotationActions.ReadGeneratedCredentials,
        description: "访问轮换后的凭据值"
      },
      {
        label: "创建配置",
        value: ProjectPermissionSecretRotationActions.Create,
        description: "创建新的密钥轮换配置"
      },
      {
        label: "修改配置",
        value: ProjectPermissionSecretRotationActions.Edit,
        description: "更新轮换配置"
      },
      {
        label: "移除配置",
        value: ProjectPermissionSecretRotationActions.Delete,
        description: "删除轮换配置"
      },
      {
        label: "轮换密钥",
        value: ProjectPermissionSecretRotationActions.RotateSecrets,
        description: "手动触发密钥轮换"
      }
    ]
  },
  [ProjectPermissionSub.SecretRollback]: {
    title: "密钥回滚",
    description: "将密钥恢复到以前的版本",
    actions: [
      {
        label: "执行回滚",
        value: "create",
        description: "将密钥回滚到先前的版本"
      },
      { label: "查看", value: "read", description: "查看回滚历史" }
    ]
  },
  [ProjectPermissionSub.SecretSyncs]: {
    title: "密钥同步",
    description: "跨环境和项目同步密钥",
    actions: [
      {
        label: "读取",
        value: ProjectPermissionSecretSyncActions.Read,
        description: "查看密钥同步配置"
      },
      {
        label: "创建",
        value: ProjectPermissionSecretSyncActions.Create,
        description: "设置到外部目标的新密钥同步"
      },
      {
        label: "修改",
        value: ProjectPermissionSecretSyncActions.Edit,
        description: "更新同步配置"
      },
      {
        label: "移除",
        value: ProjectPermissionSecretSyncActions.Delete,
        description: "删除密钥同步配置"
      },
      {
        label: "触发同步",
        value: ProjectPermissionSecretSyncActions.SyncSecrets,
        description: "手动触发密钥同步"
      },
      {
        label: "从目标位置导入密钥",
        value: ProjectPermissionSecretSyncActions.ImportSecrets,
        description: "从同步目标导入密钥"
      },
      {
        label: "从目标位置移除密钥",
        value: ProjectPermissionSecretSyncActions.RemoveSecrets,
        description: "从目标中移除已同步的密钥"
      }
    ]
  },
  [ProjectPermissionSub.PkiSyncs]: {
    title: "证书同步",
    description: "跨 PKI 实例同步证书",
    actions: [
      {
        label: "读取",
        value: ProjectPermissionPkiSyncActions.Read,
        description: "查看证书同步配置"
      },
      {
        label: "创建",
        value: ProjectPermissionPkiSyncActions.Create,
        description: "配置新的证书同步"
      },
      {
        label: "修改",
        value: ProjectPermissionPkiSyncActions.Edit,
        description: "更新同步配置"
      },
      {
        label: "移除",
        value: ProjectPermissionPkiSyncActions.Delete,
        description: "删除证书同步配置"
      },
      {
        label: "触发同步",
        value: ProjectPermissionPkiSyncActions.SyncCertificates,
        description: "手动触发证书同步"
      },
      {
        label: "从目标位置导入证书",
        value: ProjectPermissionPkiSyncActions.ImportCertificates,
        description: "从同步目标导入证书"
      },
      {
        label: "从目标位置移除证书",
        value: ProjectPermissionPkiSyncActions.RemoveCertificates,
        description: "从目标位置移除已同步的证书"
      },
      {
        label: "设置健康检查",
        value: ProjectPermissionPkiSyncActions.SetHealthCheckCommand,
        description: "设置同步在分发前于目标主机上运行的命令"
      },
      {
        label: "设置同步后命令",
        value: ProjectPermissionPkiSyncActions.SetPostSyncCommand,
        description: "设置同步在分发后于目标主机上运行的命令"
      },
      {
        label: "设置目标主机",
        value: ProjectPermissionPkiSyncActions.SetTargetHost,
        description:
          "选择使用 LDAP 连接时同步要下发到的主机。同步将使用该连接的凭据向该主机进行身份验证"
      }
    ]
  },
  [ProjectPermissionSub.PkiDiscovery]: {
    title: "PKI 发现",
    description: "发现并盘点证书",
    actions: [
      {
        label: "读取",
        value: "read",
        description: "查看 PKI 发现配置与结果"
      },
      { label: "创建", value: "create", description: "配置新的 PKI 发现扫描" },
      { label: "修改", value: "edit", description: "更新发现配置" },
      { label: "移除", value: "delete", description: "删除 PKI 发现配置" },
      { label: "运行扫描", value: "run-scan", description: "触发证书发现扫描" }
    ]
  },
  [ProjectPermissionSub.PkiCertificateInstallations]: {
    title: "证书安装",
    description: "将证书安装到目标系统",
    actions: [
      { label: "读取", value: "read", description: "查看证书安装记录" },
      { label: "修改", value: "edit", description: "更新安装属性" },
      { label: "移除", value: "delete", description: "移除证书安装记录" }
    ]
  },
  [ProjectPermissionSub.CodeSigners]: {
    title: "PKI 代码签名",
    description: "管理签名者和签名操作",
    actions: [
      { label: "读取", value: "read", description: "查看代码签名者与签名操作" },
      { label: "创建", value: "create", description: "创建新的代码签名者" },
      { label: "修改", value: "edit", description: "更新代码签名者配置" },
      { label: "移除", value: "delete", description: "删除代码签名者" },
      { label: "签名", value: "sign", description: "执行代码签名操作" }
    ]
  },
  [ProjectPermissionSub.Kmip]: {
    title: "KMIP",
    description: "通过 KMIP 协议管理密钥",
    actions: [
      {
        label: "读取客户端",
        value: ProjectPermissionKmipActions.ReadClients,
        description: "查看 KMIP 客户端及其配置"
      },
      {
        label: "创建客户端",
        value: ProjectPermissionKmipActions.CreateClients,
        description: "注册新 KMIP 客户端"
      },
      {
        label: "修改客户端",
        value: ProjectPermissionKmipActions.UpdateClients,
        description: "更新 KMIP 客户端设置"
      },
      {
        label: "删除客户端",
        value: ProjectPermissionKmipActions.DeleteClients,
        description: "移除 KMIP 客户端"
      },
      {
        label: "生成客户端证书",
        value: ProjectPermissionKmipActions.GenerateClientCertificates,
        description: "为 KMIP 客户端生成身份验证证书"
      }
    ]
  },
  [ProjectPermissionSub.SecretScanningDataSources]: {
    title: "密钥扫描数据源",
    description: "为密钥扫描配置数据源",
    actions: [
      {
        label: "读取数据源",
        value: ProjectPermissionSecretScanningDataSourceActions.Read,
        description: "查看已配置的密钥扫描数据源"
      },
      {
        label: "创建数据源",
        value: ProjectPermissionSecretScanningDataSourceActions.Create,
        description: "添加新数据源"
      },
      {
        label: "修改数据源",
        value: ProjectPermissionSecretScanningDataSourceActions.Edit,
        description: "更新数据源配置"
      },
      {
        label: "删除数据源",
        value: ProjectPermissionSecretScanningDataSourceActions.Delete,
        description: "移除数据源"
      },
      {
        label: "读取资源",
        value: ProjectPermissionSecretScanningDataSourceActions.ReadResources,
        description: "查看数据源中已发现的资源"
      },
      {
        label: "读取扫描",
        value: ProjectPermissionSecretScanningDataSourceActions.ReadScans,
        description: "查看扫描历史与结果"
      },
      {
        label: "触发扫描",
        value: ProjectPermissionSecretScanningDataSourceActions.TriggerScans,
        description: "手动发起密钥扫描"
      }
    ]
  },
  [ProjectPermissionSub.SecretScanningFindings]: {
    title: "密钥扫描发现",
    description: "查看和管理检测到的密钥暴露风险",
    actions: [
      {
        label: "读取发现项",
        value: ProjectPermissionSecretScanningFindingActions.Read,
        description: "查看检测到的密钥与漏洞"
      },
      {
        label: "更新发现结果",
        value: ProjectPermissionSecretScanningFindingActions.Update,
        description: "将发现结果标记为已解决或误报"
      }
    ]
  },
  [ProjectPermissionSub.SecretScanningConfigs]: {
    title: "密钥扫描配置",
    description: "配置密钥扫描规则和设置",
    actions: [
      {
        label: "读取配置",
        value: ProjectPermissionSecretScanningConfigActions.Read,
        description: "查看密钥扫描配置"
      },
      {
        label: "更新配置",
        value: ProjectPermissionSecretScanningConfigActions.Update,
        description: "修改扫描规则与设置"
      }
    ]
  },
  [ProjectPermissionSub.SecretEventSubscriptions]: {
    title: "密钥事件订阅",
    description: "订阅密钥生命周期事件",
    actions: [
      {
        label: "订阅创建事件",
        value: ProjectPermissionSecretEventActions.SubscribeToCreationEvents,
        description: "在创建密钥时接收通知"
      },
      {
        label: "订阅删除事件",
        value: ProjectPermissionSecretEventActions.SubscribeToDeletionEvents,
        description: "在删除密钥时接收通知"
      },
      {
        label: "订阅更新事件",
        value: ProjectPermissionSecretEventActions.SubscribeToUpdateEvents,
        description: "在更新密钥时接收通知"
      },
      {
        label: "订阅导入变更事件",
        value: ProjectPermissionSecretEventActions.SubscribeToImportMutationEvents,
        description: "在密钥导入发生变更时接收通知"
      }
    ]
  },
  [ProjectPermissionSub.AppConnections]: {
    title: "应用连接",
    description: "管理与外部平台和服务的连接",
    actions: [
      {
        label: "读取",
        value: ProjectPermissionAppConnectionActions.Read,
        description: "查看已配置的应用连接"
      },
      {
        label: "创建",
        value: ProjectPermissionAppConnectionActions.Create,
        description: "创建到外部平台和服务的新连接"
      },
      {
        label: "更新",
        value: ProjectPermissionAppConnectionActions.Edit,
        description: "修改应用连接设置"
      },
      {
        label: "删除",
        value: ProjectPermissionAppConnectionActions.Delete,
        description: "移除应用连接"
      },
      {
        label: "连接",
        value: ProjectPermissionAppConnectionActions.Connect,
        description: "建立与外部平台和服务的连接"
      },
      {
        label: "轮换凭据",
        value: ProjectPermissionAppConnectionActions.RotateCredentials,
        description: "轮换应用连接的凭据"
      }
    ]
  },
  [ProjectPermissionSub.HsmConnectors]: {
    title: "HSM 连接器",
    description: "管理将 Infisical 桥接至您的 HSM 的 HSM 连接器",
    actions: [
      {
        label: "读取",
        value: ProjectPermissionHsmConnectorActions.Read,
        description: "查看 HSM 连接器及其配置（绝不返回 PIN）"
      },
      {
        label: "创建",
        value: ProjectPermissionHsmConnectorActions.Create,
        description: "创建新的 HSM 连接器"
      },
      {
        label: "更新",
        value: ProjectPermissionHsmConnectorActions.Edit,
        description: "编辑名称、描述、密钥名称前缀、路由或轮换 PIN"
      },
      {
        label: "删除",
        value: ProjectPermissionHsmConnectorActions.Delete,
        description: "删除 HSM 连接器（若有证书引用则将被阻止）"
      },
      {
        label: "验证",
        value: ProjectPermissionHsmConnectorActions.Test,
        description: "验证连接器能否通过网关连接到 HSM"
      },
      {
        label: "附加",
        value: ProjectPermissionHsmConnectorActions.Attach,
        description:
          "签发证书时附加 HSM 连接器（将在 HSM 上生成新的密钥对）"
      }
    ]
  },
  [ProjectPermissionSub.ApprovalRequests]: {
    title: "访问请求",
    description: "查看和提交访问请求",
    actions: [
      {
        label: "读取",
        value: ProjectPermissionApprovalRequestActions.Read,
        description: "查看所有待处理的访问请求"
      },
      {
        label: "创建",
        value: ProjectPermissionApprovalRequestActions.Create,
        description: "提交新的访问请求"
      }
    ]
  },
  [ProjectPermissionSub.ApprovalRequestGrants]: {
    title: "访问授权",
    description: "管理通过已批准请求授予的访问权限",
    actions: [
      {
        label: "读取",
        value: ProjectPermissionApprovalRequestGrantActions.Read,
        description: "查看当前及历史访问授权"
      },
      {
        label: "撤销",
        value: ProjectPermissionApprovalRequestGrantActions.Revoke,
        description: "撤销活动访问授权"
      }
    ]
  },
  [ProjectPermissionSub.ProjectFolderGrant]: {
    title: "项目文件夹授权",
    description: "授予或撤销对特定环境和路径下密钥的访问权限",
    actions: [
      {
        label: "读取",
        value: ProjectPermissionProjectFolderGrantActions.ReadGrant,
        description: "查看现有项目文件夹授权"
      },
      {
        label: "创建授权",
        value: ProjectPermissionProjectFolderGrantActions.CreateGrant,
        description: "授予对指定环境和密钥路径中密钥的访问权限"
      },
      {
        label: "撤销授权",
        value: ProjectPermissionProjectFolderGrantActions.RevokeGrant,
        description: "吊销此前授予的密钥访问权限"
      }
    ]
  },
  [ProjectPermissionSub.SecretApprovalRequest]: {
    title: "密钥审批请求",
    description: "查看待审批的密钥变更请求",
    actions: [
      {
        label: "读取",
        value: ProjectPermissionSecretApprovalRequestActions.Read,
        description: "查看待处理的密钥变更请求"
      }
    ]
  }
};

const SharedPermissionSubjects = {
  [ProjectPermissionSub.AuditLogs]: true,
  [ProjectPermissionSub.Groups]: true,
  [ProjectPermissionSub.Member]: true,
  [ProjectPermissionSub.Identity]: true,
  [ProjectPermissionSub.Project]: true,
  [ProjectPermissionSub.Role]: true,
  [ProjectPermissionSub.Settings]: true,
  [ProjectPermissionSub.ApprovalRequests]: true,
  [ProjectPermissionSub.ApprovalRequestGrants]: true
};

const SecretsManagerPermissionSubjects = (enabled = false) => ({
  [ProjectPermissionSub.SecretFolders]: enabled,
  [ProjectPermissionSub.SecretImports]: enabled,
  [ProjectPermissionSub.DynamicSecrets]: enabled,
  [ProjectPermissionSub.Secrets]: enabled,
  [ProjectPermissionSub.SecretApproval]: enabled,
  [ProjectPermissionSub.Integrations]: enabled,
  [ProjectPermissionSub.SecretSyncs]: enabled,
  [ProjectPermissionSub.SecretValidationRules]: enabled,
  [ProjectPermissionSub.Kms]: enabled,
  [ProjectPermissionSub.Environments]: enabled,
  [ProjectPermissionSub.Tags]: enabled,
  [ProjectPermissionSub.Webhooks]: enabled,
  [ProjectPermissionSub.IpAllowList]: enabled,
  [ProjectPermissionSub.SecretRollback]: enabled,
  [ProjectPermissionSub.SecretRotation]: enabled,
  [ProjectPermissionSub.ServiceTokens]: enabled,
  [ProjectPermissionSub.HoneyTokens]: enabled,
  [ProjectPermissionSub.ProxiedServices]: enabled,
  [ProjectPermissionSub.Commits]: enabled,
  [ProjectPermissionSub.Insights]: enabled,
  [ProjectPermissionSub.SecretEventSubscriptions]: enabled,
  [ProjectPermissionSub.SecretApprovalRequest]: enabled,
  [ProjectPermissionSub.ProjectFolderGrant]: enabled
});

const KmsPermissionSubjects = (enabled = false) => ({
  [ProjectPermissionSub.Cmek]: enabled,
  [ProjectPermissionSub.Kmip]: enabled
});

const CertificateManagerPermissionSubjects = (enabled = false) => ({
  [ProjectPermissionSub.PkiCollections]: enabled,
  [ProjectPermissionSub.PkiAlerts]: enabled,
  [ProjectPermissionSub.CertificateInventoryViews]: enabled,
  [ProjectPermissionSub.PkiSubscribers]: enabled,
  [ProjectPermissionSub.PkiSyncs]: enabled,
  [ProjectPermissionSub.CertificateAuthorities]: enabled,
  [ProjectPermissionSub.CertificateTemplates]: false, // Hidden from UI, accessible via API only
  [ProjectPermissionSub.CertificateProfiles]: enabled,
  [ProjectPermissionSub.CertificatePolicies]: enabled,
  [ProjectPermissionSub.Application]: enabled,
  [ProjectPermissionSub.Certificates]: enabled,
  [ProjectPermissionSub.PkiDiscovery]: enabled,
  [ProjectPermissionSub.PkiCertificateInstallations]: enabled,
  [ProjectPermissionSub.CodeSigners]: enabled,
  [ProjectPermissionSub.HsmConnectors]: enabled
});

const SecretScanningSubject = (enabled = false) => ({
  [ProjectPermissionSub.SecretScanningDataSources]: enabled,
  [ProjectPermissionSub.SecretScanningFindings]: enabled,
  [ProjectPermissionSub.SecretScanningConfigs]: enabled
});

const AgentVaultPermissionSubjects = (enabled = false) => ({
  [ProjectPermissionSub.AgentVaultAccessBundles]: enabled,
  [ProjectPermissionSub.AgentVaultSessions]: enabled,
  [ProjectPermissionSub.AgentVaultProxies]: enabled,
  [ProjectPermissionSub.AgentVaultSkills]: enabled,
  [ProjectPermissionSub.AgentVaultVariables]: enabled,
  [ProjectPermissionSub.AgentVaultHooks]: enabled
});

const IacPermissionSubjects = (enabled = false) => ({
  [ProjectPermissionSub.IacRuns]: enabled,
  [ProjectPermissionSub.IacVariables]: enabled,
  [ProjectPermissionSub.IacState]: enabled,
  [ProjectPermissionSub.IacSettings]: enabled
});

// scott: this structure ensures we don't forget to add project permissions to their relevant project type
export const ProjectTypePermissionSubjects: Record<
  ProjectType,
  Record<ProjectPermissionSub, boolean>
> = {
  [ProjectType.SecretManager]: {
    ...SharedPermissionSubjects,
    ...AgentVaultPermissionSubjects(),
    ...IacPermissionSubjects(),
    ...SecretsManagerPermissionSubjects(true),
    ...KmsPermissionSubjects(),
    ...CertificateManagerPermissionSubjects(),
    ...SecretScanningSubject(),
    [ProjectPermissionSub.AppConnections]: true,
    // Approval Requests / Grants are not used in Secret Manager (secret approvals use SecretApproval policy)
    [ProjectPermissionSub.ApprovalRequests]: false,
    [ProjectPermissionSub.ApprovalRequestGrants]: false
  },
  [ProjectType.KMS]: {
    ...SharedPermissionSubjects,
    ...AgentVaultPermissionSubjects(),
    ...IacPermissionSubjects(),
    ...KmsPermissionSubjects(true),
    ...SecretsManagerPermissionSubjects(),
    ...CertificateManagerPermissionSubjects(),
    ...SecretScanningSubject(),
    [ProjectPermissionSub.AppConnections]: false
  },
  [ProjectType.CertificateManager]: {
    ...SharedPermissionSubjects,
    ...AgentVaultPermissionSubjects(),
    ...IacPermissionSubjects(),
    ...CertificateManagerPermissionSubjects(true),
    ...KmsPermissionSubjects(),
    ...SecretsManagerPermissionSubjects(),
    ...SecretScanningSubject(),
    [ProjectPermissionSub.AppConnections]: true
  },
  [ProjectType.SecretScanning]: {
    ...SharedPermissionSubjects,
    ...AgentVaultPermissionSubjects(),
    ...IacPermissionSubjects(),
    ...SecretScanningSubject(true),
    ...CertificateManagerPermissionSubjects(),
    ...KmsPermissionSubjects(),
    ...SecretsManagerPermissionSubjects(),
    [ProjectPermissionSub.AppConnections]: true
  },
  [ProjectType.PAM]: {
    ...SharedPermissionSubjects,
    ...AgentVaultPermissionSubjects(),
    ...IacPermissionSubjects(),
    ...SecretScanningSubject(),
    ...CertificateManagerPermissionSubjects(),
    ...KmsPermissionSubjects(),
    ...SecretsManagerPermissionSubjects(),
    [ProjectPermissionSub.AppConnections]: false
  },
  [ProjectType.AgentVault]: {
    ...SharedPermissionSubjects,
    ...AgentVaultPermissionSubjects(true),
    ...IacPermissionSubjects(),
    ...SecretScanningSubject(),
    ...CertificateManagerPermissionSubjects(),
    ...KmsPermissionSubjects(),
    ...SecretsManagerPermissionSubjects(),
    [ProjectPermissionSub.AppConnections]: false
  },
  [ProjectType.InfraManager]: {
    ...SharedPermissionSubjects,
    ...AgentVaultPermissionSubjects(),
    ...IacPermissionSubjects(true),
    ...SecretScanningSubject(),
    ...CertificateManagerPermissionSubjects(),
    ...KmsPermissionSubjects(),
    ...SecretsManagerPermissionSubjects(),
    [ProjectPermissionSub.AppConnections]: true
  }
};

export type RoleTemplate = {
  id: string;
  name: string;
  description: string;
  icon: LucideIcon;
  permissions: { subject: ProjectPermissionSub; actions: string[] }[];
};

const projectManagerTemplate = (
  additionalPermissions: RoleTemplate["permissions"] = []
): RoleTemplate => ({
  id: "project-manager",
  name: "Project Management Policies",
  description: "授予管理项目成员和设置的权限",
  icon: UsersIcon,
  permissions: [
    {
      subject: ProjectPermissionSub.AuditLogs,
      actions: [ProjectPermissionAuditLogsActions.Read]
    },
    {
      subject: ProjectPermissionSub.Groups,
      actions: Object.values(ProjectPermissionGroupActions).filter(
        (a) => a !== ProjectPermissionGroupActions.GrantPrivileges
      )
    },
    {
      subject: ProjectPermissionSub.Member,
      actions: Object.values(ProjectPermissionMemberActions).filter(
        (a) => a !== ProjectPermissionMemberActions.GrantPrivileges
      )
    },
    {
      subject: ProjectPermissionSub.Identity,
      actions: Object.values(ProjectPermissionIdentityActions).filter(
        (a) => a !== ProjectPermissionIdentityActions.GrantPrivileges
      )
    },
    {
      subject: ProjectPermissionSub.Project,
      actions: [ProjectPermissionActions.Edit, ProjectPermissionActions.Delete]
    },
    { subject: ProjectPermissionSub.Role, actions: Object.values(ProjectPermissionActions) },
    {
      subject: ProjectPermissionSub.Settings,
      actions: [ProjectPermissionActions.Read, ProjectPermissionActions.Edit]
    },
    ...additionalPermissions
  ]
});

export const RoleTemplates: Record<ProjectType, RoleTemplate[]> = {
  [ProjectType.KMS]: [
    {
      id: "kms-viewer",
      name: "KMS Viewing Policies",
      description: "授予 KMS 密钥和 KMIP 客户端的读取权限",
      icon: EyeIcon,
      permissions: [
        {
          subject: ProjectPermissionSub.Cmek,
          actions: [ProjectPermissionCmekActions.Read]
        },
        {
          subject: ProjectPermissionSub.Kmip,
          actions: [ProjectPermissionKmipActions.ReadClients]
        }
      ]
    },
    {
      id: "key-editor",
      name: "KMS Key Editing Policies",
      description: "授予 KMS 密钥的读取和编辑权限",
      icon: KeyRoundIcon,
      permissions: [
        {
          subject: ProjectPermissionSub.Cmek,
          actions: Object.values(ProjectPermissionCmekActions)
        }
      ]
    },
    {
      id: "kmip-editor",
      name: "KMIP Client Editing Policies",
      description: "授予 KMIP 客户端的读取和编辑权限",
      icon: ServerIcon,
      permissions: [
        {
          subject: ProjectPermissionSub.Kmip,
          actions: Object.values(ProjectPermissionKmipActions)
        }
      ]
    },
    projectManagerTemplate()
  ],
  [ProjectType.CertificateManager]: [
    {
      id: "cert-viewer",
      name: "Certificate Viewing Policies",
      description: "授予证书及相关资源的读取权限",
      icon: EyeIcon,
      permissions: [
        {
          subject: ProjectPermissionSub.PkiCollections,
          actions: [ProjectPermissionActions.Read]
        },
        {
          subject: ProjectPermissionSub.PkiAlerts,
          actions: [ProjectPermissionActions.Read]
        },
        {
          subject: ProjectPermissionSub.CertificateInventoryViews,
          actions: Object.values(ProjectPermissionActions)
        },
        {
          subject: ProjectPermissionSub.CertificateAuthorities,
          actions: [ProjectPermissionActions.Read]
        },
        {
          subject: ProjectPermissionSub.CertificateTemplates,
          actions: [ProjectPermissionActions.Read]
        },
        {
          subject: ProjectPermissionSub.Certificates,
          actions: [
            ProjectPermissionCertificateActions.Read,
            ProjectPermissionCertificateActions.ReadPrivateKey
          ]
        },
        {
          subject: ProjectPermissionSub.PkiSyncs,
          actions: [ProjectPermissionPkiSyncActions.Read]
        },
        {
          subject: ProjectPermissionSub.CertificateProfiles,
          actions: [ProjectPermissionCertificateProfileActions.Read]
        }
      ]
    },
    {
      id: "cert-editor",
      name: "Certificate Editing Policies",
      description: "授予证书及相关资源的读取和编辑权限",
      icon: PencilIcon,
      permissions: [
        {
          subject: ProjectPermissionSub.PkiCollections,
          actions: Object.values(ProjectPermissionActions)
        },
        {
          subject: ProjectPermissionSub.PkiAlerts,
          actions: Object.values(ProjectPermissionActions)
        },
        {
          subject: ProjectPermissionSub.CertificateInventoryViews,
          actions: Object.values(ProjectPermissionActions)
        },
        {
          subject: ProjectPermissionSub.CertificateAuthorities,
          actions: Object.values(ProjectPermissionActions)
        },
        {
          subject: ProjectPermissionSub.CertificateTemplates,
          actions: Object.values(ProjectPermissionActions)
        },
        {
          subject: ProjectPermissionSub.Certificates,
          actions: Object.values(ProjectPermissionCertificateActions)
        },
        {
          subject: ProjectPermissionSub.PkiSyncs,
          actions: Object.values(ProjectPermissionPkiSyncActions)
        },
        {
          subject: ProjectPermissionSub.CertificateProfiles,
          actions: Object.values(ProjectPermissionCertificateProfileActions)
        }
      ]
    },
    projectManagerTemplate()
  ],
  [ProjectType.SecretScanning]: [
    {
      id: "scanning-viewer",
      name: "Secret Scanning Viewing Policies",
      description: "授予数据源及扫描发现的读取权限",
      icon: EyeIcon,
      permissions: [
        {
          subject: ProjectPermissionSub.SecretScanningDataSources,
          actions: [
            ProjectPermissionSecretScanningDataSourceActions.Read,
            ProjectPermissionSecretScanningDataSourceActions.ReadResources,
            ProjectPermissionSecretScanningDataSourceActions.ReadScans
          ]
        },
        {
          subject: ProjectPermissionSub.SecretScanningFindings,
          actions: [ProjectPermissionSecretScanningFindingActions.Read]
        },
        {
          subject: ProjectPermissionSub.SecretScanningConfigs,
          actions: [ProjectPermissionSecretScanningConfigActions.Read]
        }
      ]
    },
    {
      id: "scanning-editor",
      name: "Secret Scanning Editing Policies",
      description: "授予数据源及扫描发现的读取和编辑权限",
      icon: PencilIcon,
      permissions: [
        {
          subject: ProjectPermissionSub.SecretScanningDataSources,
          actions: Object.values(ProjectPermissionSecretScanningDataSourceActions)
        },
        {
          subject: ProjectPermissionSub.SecretScanningFindings,
          actions: Object.values(ProjectPermissionSecretScanningFindingActions)
        },
        {
          subject: ProjectPermissionSub.SecretScanningConfigs,
          actions: [ProjectPermissionSecretScanningConfigActions.Read]
        }
      ]
    },
    projectManagerTemplate([
      {
        subject: ProjectPermissionSub.SecretScanningConfigs,
        actions: Object.values(ProjectPermissionSecretScanningConfigActions)
      }
    ])
  ],
  [ProjectType.SecretManager]: [
    {
      id: "secret-viewer",
      name: "Secret Viewing Policies",
      description: "授予密钥及相关资源的读取权限",
      icon: EyeIcon,
      permissions: [
        {
          subject: ProjectPermissionSub.SecretRollback,
          actions: [ProjectPermissionActions.Read]
        },
        {
          subject: ProjectPermissionSub.SecretImports,
          actions: [ProjectPermissionActions.Read]
        },
        {
          subject: ProjectPermissionSub.Secrets,
          actions: [
            ProjectPermissionSecretActions.DescribeSecret,
            ProjectPermissionSecretActions.ReadValue
          ]
        },
        {
          subject: ProjectPermissionSub.DynamicSecrets,
          actions: [ProjectPermissionDynamicSecretActions.ReadRootCredential]
        },
        {
          subject: ProjectPermissionSub.Environments,
          actions: [ProjectPermissionActions.Read]
        },
        {
          subject: ProjectPermissionSub.Tags,
          actions: [ProjectPermissionActions.Read]
        },
        {
          subject: ProjectPermissionSub.SecretRotation,
          actions: [ProjectPermissionSecretRotationActions.Read]
        },
        {
          subject: ProjectPermissionSub.Integrations,
          actions: [ProjectPermissionActions.Read]
        },
        {
          subject: ProjectPermissionSub.SecretSyncs,
          actions: [ProjectPermissionSecretSyncActions.Read]
        },
        {
          subject: ProjectPermissionSub.Commits,
          actions: [ProjectPermissionCommitsActions.Read]
        },
        {
          subject: ProjectPermissionSub.HoneyTokens,
          actions: [ProjectPermissionHoneyTokenActions.Read]
        },
        {
          subject: ProjectPermissionSub.ProxiedServices,
          actions: [ProjectPermissionProxiedServiceActions.Read]
        }
      ]
    },
    {
      id: "secret-editor",
      name: "Secret Editing Policies",
      description: "授予密钥及相关资源的读取和编辑权限",
      icon: PencilIcon,
      permissions: [
        {
          subject: ProjectPermissionSub.Environments,
          actions: Object.values(ProjectPermissionActions)
        },
        {
          subject: ProjectPermissionSub.DynamicSecrets,
          actions: Object.values(ProjectPermissionDynamicSecretActions)
        },
        {
          subject: ProjectPermissionSub.Secrets,
          actions: [
            ProjectPermissionSecretActions.DescribeSecret,
            ProjectPermissionSecretActions.ReadValue,
            ProjectPermissionSecretActions.Edit,
            ProjectPermissionSecretActions.Create,
            ProjectPermissionSecretActions.Delete
          ]
        },
        {
          subject: ProjectPermissionSub.SecretRollback,
          actions: [ProjectPermissionActions.Read, ProjectPermissionActions.Create]
        },
        {
          subject: ProjectPermissionSub.Tags,
          actions: Object.values(ProjectPermissionActions)
        },
        {
          subject: ProjectPermissionSub.SecretImports,
          actions: Object.values(ProjectPermissionActions)
        },
        {
          subject: ProjectPermissionSub.SecretRotation,
          actions: Object.values(ProjectPermissionSecretRotationActions)
        },
        {
          subject: ProjectPermissionSub.SecretFolders,
          actions: [
            ProjectPermissionActions.Create,
            ProjectPermissionActions.Edit,
            ProjectPermissionActions.Delete
          ]
        },
        {
          subject: ProjectPermissionSub.Integrations,
          actions: Object.values(ProjectPermissionActions)
        },
        {
          subject: ProjectPermissionSub.SecretSyncs,
          actions: Object.values(ProjectPermissionSecretSyncActions)
        },
        {
          subject: ProjectPermissionSub.Commits,
          actions: Object.values(ProjectPermissionCommitsActions)
        },
        {
          subject: ProjectPermissionSub.HoneyTokens,
          actions: Object.values(ProjectPermissionHoneyTokenActions)
        },
        {
          subject: ProjectPermissionSub.ProxiedServices,
          actions: Object.values(ProjectPermissionProxiedServiceActions)
        }
      ]
    },
    projectManagerTemplate([
      {
        subject: ProjectPermissionSub.IpAllowList,
        actions: Object.values(ProjectPermissionActions)
      },
      {
        subject: ProjectPermissionSub.Kms,
        actions: [ProjectPermissionActions.Edit]
      },
      {
        subject: ProjectPermissionSub.SecretApproval,
        actions: Object.values(ProjectPermissionActions)
      },
      {
        subject: ProjectPermissionSub.ServiceTokens,
        actions: Object.values(ProjectPermissionActions)
      },
      {
        subject: ProjectPermissionSub.HoneyTokens,
        actions: Object.values(ProjectPermissionHoneyTokenActions)
      },
      {
        subject: ProjectPermissionSub.ProxiedServices,
        actions: Object.values(ProjectPermissionProxiedServiceActions)
      },
      {
        subject: ProjectPermissionSub.Webhooks,
        actions: Object.values(ProjectPermissionActions)
      }
    ]),
    {
      id: "agent-proxy",
      name: "Agent Proxy Policies",
      description: "读取密钥值、签发动态密钥租约并报告服务用量",
      icon: Share2Icon,
      permissions: [
        {
          subject: ProjectPermissionSub.Secrets,
          actions: [
            ProjectPermissionSecretActions.DescribeSecret,
            ProjectPermissionSecretActions.ReadValue
          ]
        },
        {
          subject: ProjectPermissionSub.DynamicSecrets,
          actions: [ProjectPermissionDynamicSecretActions.Lease]
        },
        {
          subject: ProjectPermissionSub.ProxiedServices,
          actions: [ProjectPermissionProxiedServiceActions.ReportUsage]
        }
      ]
    },
    {
      id: "agent",
      name: "Agent Policies",
      description: "通过代理服务路由流量",
      icon: BotIcon,
      permissions: [
        {
          subject: ProjectPermissionSub.ProxiedServices,
          actions: [ProjectPermissionProxiedServiceActions.Proxy]
        }
      ]
    }
  ],
  [ProjectType.PAM]: [projectManagerTemplate()],
  [ProjectType.AgentVault]: [projectManagerTemplate()],
  [ProjectType.InfraManager]: [projectManagerTemplate()]
};
