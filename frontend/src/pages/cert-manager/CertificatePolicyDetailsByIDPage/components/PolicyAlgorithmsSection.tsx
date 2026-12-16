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
import { getAlgorithmDisplayName } from "@app/hooks/api/certificates/constants";

type Props = {
  policy: TCertificatePolicy;
};

export const PolicyAlgorithmsSection = ({ policy }: Props) => {
  const signatures = policy.algorithms?.signature ?? [];
  const keys = policy.algorithms?.keyAlgorithm ?? [];

  if (signatures.length === 0 && keys.length === 0) {
    return null;
  }

  return (
    <Card className="w-full">
      <CardHeader className="border-b">
        <CardTitle>算法</CardTitle>
        <CardDescription>允许用于签发证书的加密算法</CardDescription>
      </CardHeader>
      <CardContent>
        <DetailGroup>
          {signatures.length > 0 && (
            <Detail>
              <DetailLabel>签名算法</DetailLabel>
              <DetailValue className="flex flex-wrap gap-1">
                {signatures.map((sig) => (
                  <Badge key={sig} variant="neutral">
                    {getAlgorithmDisplayName(sig)}
                  </Badge>
                ))}
              </DetailValue>
            </Detail>
          )}

          {keys.length > 0 && (
            <Detail>
              <DetailLabel>密钥算法</DetailLabel>
              <DetailValue className="flex flex-wrap gap-1">
                {keys.map((key) => (
                  <Badge key={key} variant="neutral">
                    {getAlgorithmDisplayName(key)}
                  </Badge>
                ))}
              </DetailValue>
            </Detail>
          )}
        </DetailGroup>
      </CardContent>
    </Card>
  );
};
