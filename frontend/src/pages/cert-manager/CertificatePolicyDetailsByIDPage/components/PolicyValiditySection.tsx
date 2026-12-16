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
import { CertPolicyState } from "@app/helpers/certificateConstants";
import { TCertificatePolicy } from "@app/hooks/api/certificatePolicies";

type Props = {
  policy: TCertificatePolicy;
};

const policyStateLabel: Record<CertPolicyState, string> = {
  [CertPolicyState.ALLOWED]: "Allowed",
  [CertPolicyState.REQUIRED]: "Required",
  [CertPolicyState.DENIED]: "Denied"
};

const policyStateVariant = (state: CertPolicyState): "success" | "info" | "danger" | "neutral" => {
  switch (state) {
    case CertPolicyState.REQUIRED:
      return "success";
    case CertPolicyState.DENIED:
      return "danger";
    case CertPolicyState.ALLOWED:
      return "info";
    default:
      return "neutral";
  }
};

export const PolicyValiditySection = ({ policy }: Props) => {
  const maxValidity = policy.validity?.max;
  const { basicConstraints } = policy;

  if (!maxValidity && !basicConstraints) {
    return null;
  }

  const isCAState = basicConstraints?.isCA as CertPolicyState | undefined;

  return (
    <Card className="w-full">
      <CardHeader className="border-b">
        <CardTitle>有效期与约束</CardTitle>
        <CardDescription>
          应用于已签发证书的有效期和基本约束
        </CardDescription>
      </CardHeader>
      <CardContent>
        <DetailGroup>
          {maxValidity && (
            <Detail>
              <DetailLabel>最长有效期</DetailLabel>
              <DetailValue>{maxValidity}</DetailValue>
            </Detail>
          )}

          {isCAState && (
            <Detail>
              <DetailLabel>是否为 CA</DetailLabel>
              <DetailValue>
                <Badge variant={policyStateVariant(isCAState)}>{policyStateLabel[isCAState]}</Badge>
              </DetailValue>
            </Detail>
          )}

          {basicConstraints?.maxPathLength !== undefined && (
            <Detail>
              <DetailLabel>最大路径长度</DetailLabel>
              <DetailValue>{basicConstraints.maxPathLength}</DetailValue>
            </Detail>
          )}
        </DetailGroup>
      </CardContent>
    </Card>
  );
};
