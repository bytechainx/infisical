import { BanIcon } from "lucide-react";

import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Detail,
  DetailGroup,
  DetailLabel,
  DetailValue
} from "@app/components/v3";
import { TCertificatePolicy } from "@app/hooks/api/certificatePolicies";

type Props = {
  policy: TCertificatePolicy;
};

export const PolicyWildcardsSection = ({ policy }: Props) => {
  if (policy.allowWildcardCertificates) {
    return null;
  }

  return (
    <Card className="w-full">
      <CardHeader className="border-b">
        <CardTitle>通配符证书</CardTitle>
        <CardDescription>
          包含 * 的通用名称或 DNS SAN（例如 *.example.com）将被拒绝，即使规则允许亦然。
        </CardDescription>
      </CardHeader>
      <CardContent>
        <DetailGroup>
          <Detail>
            <DetailLabel>通用名称与 DNS SAN</DetailLabel>
            <DetailValue>
              <Badge variant="danger">
                <BanIcon />
                已屏蔽通配符
              </Badge>
            </DetailValue>
          </Detail>
        </DetailGroup>
      </CardContent>
    </Card>
  );
};
