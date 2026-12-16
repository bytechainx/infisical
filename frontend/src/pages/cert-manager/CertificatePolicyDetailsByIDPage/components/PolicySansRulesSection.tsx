import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DetailGroup
} from "@app/components/v3";
import {
  CertSubjectAlternativeNameType,
  formatRequestReferenceValue,
  formatSANType
} from "@app/helpers/certificateConstants";
import { TCertificatePolicy } from "@app/hooks/api/certificatePolicies";

import { RuleList } from "./RuleList";

type Props = {
  policy: TCertificatePolicy;
};

export const PolicySansRulesSection = ({ policy }: Props) => {
  if (!policy.sans) {
    return null;
  }

  const entries = policy.sans.filter(
    (rule) =>
      (rule.allowed && rule.allowed.length > 0) ||
      (rule.required && rule.required.length > 0) ||
      (rule.denied && rule.denied.length > 0)
  );

  return (
    <Card className="w-full">
      <CardHeader className="border-b">
        <CardTitle>使用者备用名称</CardTitle>
        <CardDescription>对所签发证书中 SAN 条目的约束</CardDescription>
      </CardHeader>
      <CardContent>
        {entries.length === 0 ? (
          <p className="text-sm text-muted">
            不允许任何主题备用名称。基于此策略签发的证书不能包含任何 SAN。
          </p>
        ) : (
          <DetailGroup>
            {entries.map((rule, idx) => (
              <div
                // eslint-disable-next-line react/no-array-index-key
                key={`${rule.type}-${idx}`}
                className="flex flex-col gap-y-3 border-b border-border-subtle pb-3 last:border-b-0 last:pb-0"
              >
                <div className="text-sm font-medium text-foreground">
                  {formatSANType(rule.type as CertSubjectAlternativeNameType)}
                </div>
                <RuleList
                  label="允许"
                  values={rule.allowed}
                  formatter={formatRequestReferenceValue}
                />
                <RuleList
                  label="必填"
                  values={rule.required}
                  formatter={formatRequestReferenceValue}
                />
                <RuleList
                  label="已拒绝"
                  values={rule.denied}
                  formatter={formatRequestReferenceValue}
                />
              </div>
            ))}
          </DetailGroup>
        )}
      </CardContent>
    </Card>
  );
};
