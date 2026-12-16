/* eslint-disable no-nested-ternary */
import type { ReactNode } from "react";
import { Link, useParams } from "@tanstack/react-router";
import { ExternalLinkIcon, HardDriveIcon, InfoIcon, UserIcon } from "lucide-react";

import { getCertificateDisplayName } from "@app/components/utilities/certificateDisplayUtils";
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
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { CertSource, CertStatus, useGetCertificateById } from "@app/hooks/api";
import { crlReasonCodeToNameMap } from "@app/hooks/api/certificates/constants";
import {
  formatDateUTC,
  UtcDateWithLocalTooltip
} from "@app/pages/cert-manager/components/UtcDateWithLocalTooltip";

import {
  getCertificateChangeSummary,
  getCertificateDisplayStatus,
  getCertSourceLabel,
  getCertValidUntilBadgeDetails,
  getProviderReference,
  getRevokedAtNote
} from "../../CertificatesPage/components/CertificatesTable.utils";
import { CertificateMetadataSection } from "./CertificateMetadataSection";

type Props = {
  certificateId: string;
  pendingActionBadges?: ReactNode;
};

const CertificateChangeValue = ({
  change
}: {
  change: Parameters<typeof getCertificateChangeSummary>[0];
}) => {
  const summary = getCertificateChangeSummary(change);
  if (!summary) return <span className="text-muted">未记录</span>;

  const ActorIcon = summary.actorKind === "machine-identity" ? HardDriveIcon : UserIcon;
  return (
    <div className="flex flex-col">
      <span className="flex items-center gap-1.5">
        {summary.actorKind && (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                className="inline-flex shrink-0 rounded-sm text-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                aria-label={summary.actorKind === "machine-identity" ? "机器身份" : "用户"}
              >
                <ActorIcon className="size-3.5" />
              </button>
            </TooltipTrigger>
            <TooltipContent>
              <div className="flex flex-col">
                <span>
                  {summary.actorKind === "machine-identity" ? "机器身份" : "用户"}
                </span>
                {summary.actorId && <span className="font-mono text-xs">{summary.actorId}</span>}
              </div>
            </TooltipContent>
          </Tooltip>
        )}
        {summary.actor}
      </span>
      {summary.detail && <span className="text-xs text-muted">{summary.detail}</span>}
    </div>
  );
};

export const CertificateOverviewSection = ({ certificateId, pendingActionBadges }: Props) => {
  const { orgId } = useParams({
    from: "/_authenticate/_inject-org-details/_org-layout/organizations/$orgId/cert-manager/_cert-manager-layout/certificates/$certificateId"
  });
  const { data: certificateData, isLoading } = useGetCertificateById(certificateId);
  const certificate = certificateData?.certificate;

  if (isLoading) {
    return (
      <div className="flex w-full flex-col gap-5 lg:max-w-[24rem]">
        <Card>
          <CardContent className="flex items-center justify-center py-8">
            <p className="text-sm text-muted">Loading...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!certificate) {
    return null;
  }

  const { variant: expiryVariant, label: expiryLabel } = getCertValidUntilBadgeDetails(
    certificate.notAfter
  );
  const displayStatus = getCertificateDisplayStatus(certificate);
  const revocationReasonName =
    certificate.revocationReason !== null && certificate.revocationReason !== undefined
      ? crlReasonCodeToNameMap[certificate.revocationReason]
      : undefined;
  const revokedAtNote = getRevokedAtNote(certificate.revokedVia);

  const showCaLink = certificate.caId && certificate.caName && certificate.caType === "internal";
  const providerReference = getProviderReference(certificate.externalMetadata);

  return (
    <div className="flex w-full flex-col gap-5 lg:max-w-[24rem]">
      <Card>
        <CardHeader className="border-b">
          <CardTitle>概览</CardTitle>
          <CardDescription>证书概览</CardDescription>
        </CardHeader>
        <CardContent>
          <DetailGroup>
            <Detail>
              <DetailLabel>通用名称</DetailLabel>
              <DetailValue>
                {certificate.commonName || <span className="text-muted">—</span>}
              </DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>证书 ID</DetailLabel>
              <DetailValue className="flex items-center gap-2 font-mono text-xs">
                {certificate.id}
                <CopyButton value={certificate.id} ariaLabel="Copy certificate ID" />
              </DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>订单 ID</DetailLabel>
              <DetailValue className="flex items-center gap-2 font-mono text-xs">
                {certificate.orderId ? (
                  <>
                    {certificate.orderId}
                    <CopyButton value={certificate.orderId} ariaLabel="Copy order ID" />
                  </>
                ) : (
                  <span className="text-muted">—</span>
                )}
              </DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>状态</DetailLabel>
              <DetailValue>
                <div className="flex items-center gap-1">
                  {displayStatus.status === CertStatus.ACTIVE ? (
                    <Badge variant={expiryVariant}>{expiryLabel}</Badge>
                  ) : (
                    <Badge variant={displayStatus.variant}>{displayStatus.label}</Badge>
                  )}
                  {certificate.deletedAt && certificate.status === CertStatus.REVOKED && (
                    <Badge variant="danger">已撤销</Badge>
                  )}
                  {pendingActionBadges}
                </div>
              </DetailValue>
            </Detail>
            {certificate.status === CertStatus.REVOKED && (
              <>
                <Detail>
                  <DetailLabel>吊销人</DetailLabel>
                  <DetailValue>
                    <CertificateChangeValue
                      change={{
                        actorType: certificate.revokedByActorType,
                        actorId: certificate.revokedByActorId,
                        actorName: certificate.revokedByActorName,
                        via: certificate.revokedVia
                      }}
                    />
                  </DetailValue>
                </Detail>
                {certificate.revokedAt && (
                  <Detail>
                    <DetailLabel>吊销时间</DetailLabel>
                    <DetailValue>
                      <div className="flex items-center gap-1.5">
                        <UtcDateWithLocalTooltip date={certificate.revokedAt} />
                        {revokedAtNote && (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                className="inline-flex shrink-0 rounded-sm text-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                aria-label={revokedAtNote}
                              >
                                <InfoIcon className="size-3.5" />
                              </button>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-xs">{revokedAtNote}</TooltipContent>
                          </Tooltip>
                        )}
                      </div>
                    </DetailValue>
                  </Detail>
                )}
                {revocationReasonName && (
                  <Detail>
                    <DetailLabel>吊销原因</DetailLabel>
                    <DetailValue>{revocationReasonName}</DetailValue>
                  </Detail>
                )}
              </>
            )}
            {certificate.renewedByCertificateId && (
              <>
                <Detail>
                  <DetailLabel>续订请求人</DetailLabel>
                  <DetailValue>
                    <CertificateChangeValue
                      change={{
                        actorType: certificate.renewedByActorType,
                        actorId: certificate.renewedByActorId,
                        actorName: certificate.renewedByActorName,
                        via: certificate.renewedVia
                      }}
                    />
                  </DetailValue>
                </Detail>
                {certificate.renewedAt && (
                  <Detail>
                    <DetailLabel>续订时间</DetailLabel>
                    <DetailValue>
                      <UtcDateWithLocalTooltip date={certificate.renewedAt} />
                    </DetailValue>
                  </Detail>
                )}
              </>
            )}
            {certificate.deletedAt && (
              <>
                <Detail>
                  <DetailLabel>删除者</DetailLabel>
                  <DetailValue>
                    <CertificateChangeValue
                      change={{
                        actorType: certificate.deletedByActorType,
                        actorId: certificate.deletedByActorId,
                        actorName: certificate.deletedByActorName,
                        via: certificate.deletedVia
                      }}
                    />
                  </DetailValue>
                </Detail>
                <Detail>
                  <DetailLabel>删除时间</DetailLabel>
                  <DetailValue>{formatDateUTC(certificate.deletedAt)}</DetailValue>
                </Detail>
              </>
            )}
            <Detail>
              <DetailLabel>序列号</DetailLabel>
              <DetailValue className="flex items-center gap-2 font-mono text-xs">
                {certificate.serialNumber.toUpperCase()}
                <CopyButton
                  value={certificate.serialNumber.toUpperCase()}
                  ariaLabel="Copy serial number"
                />
              </DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>有效期自</DetailLabel>
              <DetailValue>
                {certificate.notBefore ? (
                  <UtcDateWithLocalTooltip date={certificate.notBefore} />
                ) : (
                  <span className="text-muted">—</span>
                )}
              </DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>有效期至</DetailLabel>
              <DetailValue>
                {certificate.notAfter ? (
                  <UtcDateWithLocalTooltip date={certificate.notAfter} />
                ) : (
                  <span className="text-muted">—</span>
                )}
              </DetailValue>
            </Detail>
          </DetailGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="border-b">
          <CardTitle>签发</CardTitle>
          <CardDescription>证书颁发机构与证书配置文件信息</CardDescription>
        </CardHeader>
        <CardContent>
          <DetailGroup>
            <Detail>
              <DetailLabel>证书颁发机构</DetailLabel>
              <DetailValue>
                {showCaLink && (
                  <Link
                    to="/organizations/$orgId/cert-manager/ca/$caId"
                    params={{ orgId, caId: certificate.caId }}
                    className="inline-flex items-center gap-1 underline"
                  >
                    {certificate.caName}
                    <ExternalLinkIcon className="size-3.5 text-muted" />
                  </Link>
                )}
                {!showCaLink &&
                  (certificate.caName || certificate.discoveryMetadata?.issuerCommonName || (
                    <span className="text-muted">—</span>
                  ))}
              </DetailValue>
            </Detail>
            {!certificate.caId && certificate.discoveryMetadata?.issuerOrganization && (
              <Detail>
                <DetailLabel>颁发者组织</DetailLabel>
                <DetailValue>{certificate.discoveryMetadata.issuerOrganization}</DetailValue>
              </Detail>
            )}
            {certificate.applicationId && certificate.applicationName && (
              <Detail>
                <DetailLabel>应用</DetailLabel>
                <DetailValue>
                  <Link
                    to="/organizations/$orgId/cert-manager/applications/$applicationName"
                    params={{
                      orgId,
                      applicationName: certificate.applicationName
                    }}
                    className="inline-flex items-center gap-1 underline"
                  >
                    {certificate.applicationName}
                    <ExternalLinkIcon className="size-3.5 text-muted" />
                  </Link>
                </DetailValue>
              </Detail>
            )}
            <Detail>
              <DetailLabel>配置</DetailLabel>
              <DetailValue>
                {certificate.profileName || <span className="text-muted">—</span>}
              </DetailValue>
            </Detail>
            {providerReference && (
              <>
                <Detail>
                  <DetailLabel>提供商</DetailLabel>
                  <DetailValue>{providerReference.provider}</DetailValue>
                </Detail>
                {providerReference.references.map((reference) => (
                  <Detail key={reference.label}>
                    <DetailLabel>{reference.label}</DetailLabel>
                    {reference.copyLabel ? (
                      <DetailValue className="flex items-center gap-2 font-mono text-xs">
                        {reference.value}
                        <CopyButton value={reference.value} ariaLabel={reference.copyLabel} />
                      </DetailValue>
                    ) : (
                      <DetailValue className="font-mono">{reference.value}</DetailValue>
                    )}
                  </Detail>
                ))}
              </>
            )}
            <Detail>
              <DetailLabel>来源</DetailLabel>
              <DetailValue>
                <Badge
                  variant={
                    certificate.source === CertSource.Discovered
                      ? "info"
                      : certificate.source === CertSource.Imported
                        ? "neutral"
                        : "project"
                  }
                >
                  {getCertSourceLabel(certificate.source ?? null)}
                </Badge>
              </DetailValue>
            </Detail>
            {certificate.renewedFromCertificateId && (
              <Detail>
                <DetailLabel>续订自</DetailLabel>
                <DetailValue>
                  <Link
                    to="/organizations/$orgId/cert-manager/certificates/$certificateId"
                    params={{
                      orgId,
                      certificateId: certificate.renewedFromCertificateId
                    }}
                    className="inline-flex items-center gap-1 underline"
                  >
                    {
                      getCertificateDisplayName(
                        certificate,
                        64,
                        certificate.renewedFromCertificateId
                      ).displayName
                    }
                    <ExternalLinkIcon className="size-3.5 text-muted" />
                  </Link>
                </DetailValue>
              </Detail>
            )}
            {certificate.renewedByCertificateId && (
              <Detail>
                <DetailLabel>替换为</DetailLabel>
                <DetailValue>
                  <Link
                    to="/organizations/$orgId/cert-manager/certificates/$certificateId"
                    params={{
                      orgId,
                      certificateId: certificate.renewedByCertificateId
                    }}
                    className="inline-flex items-center gap-1 underline"
                  >
                    {
                      getCertificateDisplayName(certificate, 64, certificate.renewedByCertificateId)
                        .displayName
                    }
                    <ExternalLinkIcon className="size-3.5 text-muted" />
                  </Link>
                </DetailValue>
              </Detail>
            )}
          </DetailGroup>
        </CardContent>
      </Card>

      <CertificateMetadataSection certificateId={certificateId} />
    </div>
  );
};
