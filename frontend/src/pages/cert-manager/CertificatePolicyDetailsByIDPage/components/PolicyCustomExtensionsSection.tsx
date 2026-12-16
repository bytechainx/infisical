import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DetailGroup
} from "@app/components/v3";
import {
  CertExtensionCriticality,
  customExtensionLabelFor
} from "@app/helpers/certificateConstants";
import { TCertificatePolicy } from "@app/hooks/api/certificatePolicies";

import { RuleList } from "./RuleList";

type Props = {
  policy: TCertificatePolicy;
};

const CRITICALITY_LABEL: Record<CertExtensionCriticality, string> = {
  [CertExtensionCriticality.CRITICAL]: "Always critical",
  [CertExtensionCriticality.NOT_CRITICAL]: "Never critical"
};

export const PolicyCustomExtensionsSection = ({ policy }: Props) => {
  if (!policy.customExtensions) {
    return null;
  }

  return (
    <Card className="w-full">
      <CardHeader className="border-b">
        <CardTitle>自定义扩展</CardTitle>
        <CardDescription>
          对所签发证书中自定义 X.509 扩展的约束
        </CardDescription>
      </CardHeader>
      <CardContent>
        {policy.customExtensions.length === 0 ? (
          <p className="text-sm text-muted">
            不允许使用自定义扩展。根据此策略颁发的证书不能包含任何自定义扩展。
          </p>
        ) : (
          <DetailGroup>
            {policy.customExtensions.map((rule) => (
              <div
                key={rule.oid}
                className="flex flex-col gap-y-3 border-b border-border pb-3 last:border-b-0 last:pb-0"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-foreground">
                    {customExtensionLabelFor(rule.oid, rule.label)}
                  </span>
                  {rule.critical && (
                    <Badge variant="neutral">{CRITICALITY_LABEL[rule.critical]}</Badge>
                  )}
                </div>
                <p className="font-mono text-xs text-muted">{rule.oid}</p>
                {Boolean(rule.required?.length) && (
                  <RuleList label="必填" values={rule.required ?? []} />
                )}
                {Boolean(rule.allowed?.length) && (
                  <RuleList label="允许" values={rule.allowed ?? []} />
                )}
                {Boolean(rule.denied?.length) && (
                  <RuleList label="已拒绝" values={rule.denied ?? []} />
                )}
              </div>
            ))}
          </DetailGroup>
        )}
      </CardContent>
    </Card>
  );
};
