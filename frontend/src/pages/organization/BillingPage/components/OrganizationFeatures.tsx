import { CheckIcon } from "lucide-react";

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@app/components/v3";
import { useSubscription } from "@app/context";
import { SubscriptionPlan } from "@app/hooks/api/types";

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
  const { subscription } = useSubscription();
  const features = ORG_FEATURES.filter((feature) => feature.isEnabled(subscription));
  if (features.length === 0) return null;

  return (
    <div className="-mx-5 -mb-5 rounded-b-card border-t border-border bg-container-hover px-5">
      <Accordion type="single" collapsible variant="ghost" defaultValue="features">
        <AccordionItem value="features">
          <AccordionTrigger>
            <span className="flex items-baseline gap-2">
              <span className="text-[13px]">组织功能</span>
              <span className="text-xs font-normal text-muted">
                由您的套餐解锁并应用于所有产品
              </span>
            </span>
          </AccordionTrigger>
          <AccordionContent className="pt-1 pb-3.5">
            <ul className="grid grid-cols-1 gap-x-6 gap-y-2.5 md:grid-cols-2 xl:grid-cols-3">
              {features.map((feature) => {
                const detail = feature.detail?.(subscription);
                return (
                  <li key={feature.key} className="flex items-baseline gap-2">
                    <CheckIcon className="size-3.5 shrink-0 self-center text-success" />
                    <span className="text-[13px]">{feature.label}</span>
                    {detail && <span className="text-xs text-muted">({detail})</span>}
                  </li>
                );
              })}
            </ul>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  );
};
