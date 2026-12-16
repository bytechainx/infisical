import { TriangleAlertIcon } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@app/components/v3";
import {
  DynamicSecretRuleProvider,
  SecretRotationRuleProvider,
  SecretValidationRuleType,
  useMatchingValidationRules
} from "@app/hooks/api/secretValidationRules";

type Props = {
  type: SecretValidationRuleType.DynamicSecrets | SecretValidationRuleType.SecretRotations;
  provider: DynamicSecretRuleProvider | SecretRotationRuleProvider;
  environmentSlug?: string | null;
  secretPath?: string;
};

/**
 * Renders a warning alert when at least one active secret-validation rule
 * covers the given generated-credential scope. Surfaces that the
 * user-configured password requirements will be ignored in favor of the
 * rule's constraints.
 */
export const ValidationRuleOverrideNotice = ({
  type,
  provider,
  environmentSlug,
  secretPath
}: Props) => {
  const matching = useMatchingValidationRules({ type, provider, environmentSlug, secretPath });
  if (!matching.length) return null;

  const ruleLabel =
    matching.length === 1 ? `rule "${matching[0].name}"` : `${matching.length} rules`;

  return (
    <Alert variant="warning" className="mb-3">
      <TriangleAlertIcon />
      <AlertTitle>密码配置已被校验规则覆盖</AlertTitle>
      <AlertDescription>
        密钥校验 {ruleLabel} 适用于此范围。下方的密码配置将被忽略，系统将改为根据该规则的约束条件生成密码。
      </AlertDescription>
    </Alert>
  );
};
