import { Card } from "@infisical/cipher/ui/card";
import { Icon } from "@infisical/cipher/ui/icon";
import { Grid } from "@infisical/cipher/ui/layout";

import type { SubscriptionPlan } from "@app/hooks/api/types";

import { useBillingSubscription } from "./shared";

import styles from "./billing.module.css";

const ORG_FEATURES: {
  key: string;
  label: string;
  isEnabled: (plan: SubscriptionPlan) => boolean;
  detail?: (plan: SubscriptionPlan) => string | null;
}[] = [
  {
    key: "audit-logs",
    label: "审计日志",
    isEnabled: (plan) => plan.auditLogs,
    detail: (plan) =>
      plan.auditLogsRetentionDays ? `${plan.auditLogsRetentionDays}-day retention` : null
  },
  {
    key: "audit-log-streams",
    label: "审计日志流式传输",
    isEnabled: (plan) => plan.auditLogStreams,
    detail: (plan) =>
      plan.auditLogStreamLimit > 0
        ? `up to ${plan.auditLogStreamLimit} ${plan.auditLogStreamLimit === 1 ? "stream" : "streams"}`
        : null
  },
  { key: "saml", label: "SAML SSO", isEnabled: (plan) => plan.samlSSO },
  { key: "oidc", label: "OIDC SSO", isEnabled: (plan) => plan.oidcSSO },
  { key: "ldap", label: "LDAP", isEnabled: (plan) => plan.ldap },
  { key: "scim", label: "SCIM 预配", isEnabled: (plan) => plan.scim },
  { key: "groups", label: "用户组", isEnabled: (plan) => plan.groups },
  { key: "rbac", label: "自定义角色", isEnabled: (plan) => plan.rbac },
  { key: "mfa", label: "MFA 强制执行", isEnabled: (plan) => plan.enforceMfa },
  { key: "ip-allowlist", label: "IP 白名单", isEnabled: (plan) => plan.ipAllowlisting },
  {
    key: "sub-orgs",
    label: "子组织",
    isEnabled: (plan) => Boolean(plan.subOrganization)
  }
];

export const OrganizationFeatures = () => {
  const subscription = useBillingSubscription();
  if (!subscription) return null;
  const features = ORG_FEATURES.filter((feature) => feature.isEnabled(subscription));
  if (features.length === 0) return null;

  return (
    <Card variant="framed" title="组织功能">
      <Grid columns={3} gap={12}>
        {features.map((feature) => {
          const detail = feature.detail?.(subscription);
          return (
            <span key={feature.key} className={styles.feature}>
              <Icon name="check" size="var(--cipher-size-icon-small)" />
              <span>
                {feature.label}
                {detail && <span className={styles.secondary}> ({detail})</span>}
              </span>
            </span>
          );
        })}
      </Grid>
    </Card>
  );
};
