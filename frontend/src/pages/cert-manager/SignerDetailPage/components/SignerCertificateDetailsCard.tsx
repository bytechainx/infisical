import { Link } from "@tanstack/react-router";
import { format } from "date-fns";
import { ExternalLinkIcon } from "lucide-react";

import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CopyButton,
  Detail,
  DetailGroup,
  DetailLabel,
  DetailValue,
  Empty,
  EmptyTitle
} from "@app/components/v3";
import { useProject } from "@app/context";
import { caStatusToNameMap, getCaStatusBadgeVariant } from "@app/hooks/api/ca/constants";
import { CaStatus, CaType } from "@app/hooks/api/ca/enums";
import {
  CertKeySource,
  certKeySourceLabels,
  getNextDigicertOrderId,
  TSigner
} from "@app/hooks/api/signers";

import { getCertManagerLink } from "../../cert-manager-link";
import { CertificateAuthorityTab } from "../../CertificateAuthoritiesPage/CertificateAuthoritiesPage";

const NotSet = () => <span className="text-muted">-</span>;

const SignerCaDetail = ({ signer }: { signer: TSigner }) => {
  const { currentProject } = useProject();
  const ca = signer.certificateAuthority;
  if (!ca) return null;

  return (
    <Detail>
      <DetailLabel>证书颁发机构</DetailLabel>
      <DetailValue className="flex flex-wrap items-center gap-2">
        <Link
          {...(ca.type === CaType.INTERNAL
            ? getCertManagerLink(currentProject, `ca/${ca.id}`)
            : getCertManagerLink(currentProject, "certificate-authorities", {
                selectedTab: CertificateAuthorityTab.External
              }))}
          className="inline-flex items-center gap-1 underline"
        >
          {ca.name}
          <ExternalLinkIcon className="size-3.5 text-muted" />
        </Link>
        {ca.status !== CaStatus.ACTIVE && (
          <Badge variant={getCaStatusBadgeVariant(ca.status)}>{caStatusToNameMap[ca.status]}</Badge>
        )}
      </DetailValue>
    </Detail>
  );
};

type Props = {
  signer: TSigner;
};

const CopyableDetail = ({ label, value }: { label: string; value: string | null | undefined }) => (
  <Detail>
    <DetailLabel>{label}</DetailLabel>
    <DetailValue className="flex items-start gap-2 font-mono">
      {value ? (
        <>
          <span className="break-all">{value}</span>
          <CopyButton className="shrink-0" value={value} ariaLabel={`Copy ${label}`} />
        </>
      ) : (
        <NotSet />
      )}
    </DetailValue>
  </Detail>
);

export const SignerCertificateDetailsCard = ({ signer }: Props) => {
  const orderId = signer.externalOrder ? String(signer.externalOrder.orderId) : null;
  const nextOrderId = getNextDigicertOrderId(signer);
  const hasDetails = Boolean(signer.certificateId || orderId || signer.certificateHsmKeyLabel);

  return (
    <Card>
      <CardHeader>
        <CardTitle>证书详情</CardTitle>
        <CardDescription>颁发给此签名者的证书。</CardDescription>
      </CardHeader>
      <CardContent>
        {hasDetails ? (
          <DetailGroup>
            <Detail>
              <DetailLabel>通用名称</DetailLabel>
              <DetailValue>
                {signer.certificateCommonName ?? signer.commonName ?? <NotSet />}
              </DetailValue>
            </Detail>
            <SignerCaDetail signer={signer} />
            <CopyableDetail label="序列号" value={signer.certificateSerialNumber} />
            <Detail>
              <DetailLabel>到期</DetailLabel>
              <DetailValue>
                {signer.certificateNotAfter ? (
                  format(new Date(signer.certificateNotAfter), "MMM d, yyyy")
                ) : (
                  <NotSet />
                )}
              </DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>密钥来源</DetailLabel>
              <DetailValue>
                {signer.certificateKeySource ? (
                  (certKeySourceLabels[signer.certificateKeySource as CertKeySource] ??
                  signer.certificateKeySource)
                ) : (
                  <NotSet />
                )}
              </DetailValue>
            </Detail>
            {signer.certificateHsmKeyLabel && (
              <CopyableDetail label="HSM 密钥标签" value={signer.certificateHsmKeyLabel} />
            )}
            {orderId && <CopyableDetail label="DigiCert 订单 ID" value={orderId} />}
            {nextOrderId && (
              <CopyableDetail label="下一个 DigiCert 订单 ID" value={String(nextOrderId)} />
            )}
          </DetailGroup>
        ) : (
          <Empty className="border">
            <EmptyTitle>尚未签发任何证书</EmptyTitle>
          </Empty>
        )}
      </CardContent>
    </Card>
  );
};
