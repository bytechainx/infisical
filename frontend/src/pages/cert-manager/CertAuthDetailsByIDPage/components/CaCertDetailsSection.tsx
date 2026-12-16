import {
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
import { CaType, useGetCa } from "@app/hooks/api";
import { TInternalCertificateAuthority } from "@app/hooks/api/ca/types";

type Props = {
  caId: string;
};

export const CaCertDetailsSection = ({ caId }: Props) => {
  const { data } = useGetCa({
    caId,
    type: CaType.INTERNAL
  });

  const ca = data as TInternalCertificateAuthority;

  if (!ca) {
    return <div />;
  }

  const hasAnyDetails =
    ca.configuration.commonName ||
    ca.configuration.organization ||
    ca.configuration.ou ||
    ca.configuration.country ||
    ca.configuration.province ||
    ca.configuration.locality;

  if (!hasAnyDetails) {
    return null;
  }

  return (
    <Card className="mt-4 w-full">
      <CardHeader className="border-b">
        <CardTitle>证书详情</CardTitle>
        <CardDescription>主题和颁发者信息</CardDescription>
      </CardHeader>
      <CardContent>
        <DetailGroup>
          {ca.configuration.commonName && (
            <Detail>
              <DetailLabel>通用名称 (CN)</DetailLabel>
              <DetailValue>{ca.configuration.commonName}</DetailValue>
            </Detail>
          )}

          {ca.configuration.organization && (
            <Detail>
              <DetailLabel>组织 (O)</DetailLabel>
              <DetailValue>{ca.configuration.organization}</DetailValue>
            </Detail>
          )}

          {ca.configuration.ou && (
            <Detail>
              <DetailLabel>组织单位 (OU)</DetailLabel>
              <DetailValue>{ca.configuration.ou}</DetailValue>
            </Detail>
          )}

          {ca.configuration.country && (
            <Detail>
              <DetailLabel>国家/地区 (C)</DetailLabel>
              <DetailValue>{ca.configuration.country}</DetailValue>
            </Detail>
          )}

          {ca.configuration.province && (
            <Detail>
              <DetailLabel>州/省 (ST)</DetailLabel>
              <DetailValue>{ca.configuration.province}</DetailValue>
            </Detail>
          )}

          {ca.configuration.locality && (
            <Detail>
              <DetailLabel>城市/地区 (L)</DetailLabel>
              <DetailValue>{ca.configuration.locality}</DetailValue>
            </Detail>
          )}
        </DetailGroup>
      </CardContent>
    </Card>
  );
};
