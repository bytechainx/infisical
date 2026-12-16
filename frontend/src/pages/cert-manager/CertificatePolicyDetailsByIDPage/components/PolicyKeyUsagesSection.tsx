import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DetailGroup
} from "@app/components/v3";
import {
  CertExtendedKeyUsageType,
  CertKeyUsageType,
  formatExtendedKeyUsage,
  formatKeyUsage
} from "@app/helpers/certificateConstants";
import { TCertificatePolicy } from "@app/hooks/api/certificatePolicies";

import { RuleList } from "./RuleList";

type Props = {
  policy: TCertificatePolicy;
};

export const PolicyKeyUsagesSection = ({ policy }: Props) => {
  const ku = policy.keyUsages;
  const eku = policy.extendedKeyUsages;

  if (!ku && !eku) {
    return null;
  }

  const kuEmpty = ku && !(ku.allowed?.length || ku.required?.length || ku.denied?.length);
  const ekuEmpty = eku && !(eku.allowed?.length || eku.required?.length || eku.denied?.length);

  const formatKu = (v: string) => formatKeyUsage(v as CertKeyUsageType);
  const formatEku = (v: string) => formatExtendedKeyUsage(v as CertExtendedKeyUsageType);

  return (
    <Card className="w-full">
      <CardHeader className="border-b">
        <CardTitle>密钥用途</CardTitle>
        <CardDescription>允许、必需和禁止的证书密钥用法</CardDescription>
      </CardHeader>
      <CardContent>
        <DetailGroup>
          {ku && (
            <div className="flex flex-col gap-y-3 border-b border-border-subtle pb-3 last:border-b-0 last:pb-0">
              <div className="text-sm font-medium text-foreground">密钥用途</div>
              {kuEmpty ? (
                <p className="text-sm text-muted">
                  不允许使用密钥用法。根据此策略颁发的证书不能包含任何密钥用法。
                </p>
              ) : (
                <>
                  <RuleList label="允许" values={ku.allowed} formatter={formatKu} />
                  <RuleList label="必填" values={ku.required} formatter={formatKu} />
                  <RuleList label="已拒绝" values={ku.denied} formatter={formatKu} />
                </>
              )}
            </div>
          )}

          {eku && (
            <div className="flex flex-col gap-y-3">
              <div className="text-sm font-medium text-foreground">扩展密钥用途</div>
              {ekuEmpty ? (
                <p className="text-sm text-muted">
                  不允许使用扩展密钥用法。根据此策略颁发的证书不能包含任何扩展密钥用法。
                </p>
              ) : (
                <>
                  <RuleList label="允许" values={eku.allowed} formatter={formatEku} />
                  <RuleList label="必填" values={eku.required} formatter={formatEku} />
                  <RuleList label="已拒绝" values={eku.denied} formatter={formatEku} />
                </>
              )}
            </div>
          )}
        </DetailGroup>
      </CardContent>
    </Card>
  );
};
