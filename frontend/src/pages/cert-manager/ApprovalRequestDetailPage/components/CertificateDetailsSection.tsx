import {
  faGlobe,
  faKey,
  faLock,
  faPuzzlePiece,
  faShieldHalved,
  faTags
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Link } from "@tanstack/react-router";
import { ExternalLinkIcon } from "lucide-react";

import {
  Badge,
  ButtonGroup,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Skeleton
} from "@app/components/v3";
import { useOrganization } from "@app/context";
import { CertSubjectAlternativeNameType, formatSANType } from "@app/helpers/certificateConstants";
import {
  ApprovalRequestStatus,
  CertRequestRequestData,
  getRenewedCertificateName,
  isCertRenewalRequest,
  TApprovalRequest
} from "@app/hooks/api/approvalRequests";
import { useGetCertificateProfileById } from "@app/hooks/api/certificateProfiles";
import {
  certKeyAlgorithmToNameMap,
  EXTENDED_KEY_USAGES_OPTIONS,
  getAlgorithmDisplayName,
  KEY_USAGES_OPTIONS
} from "@app/hooks/api/certificates/constants";
import { CertKeyAlgorithm } from "@app/hooks/api/certificates/enums";
import { useGetCertificateRequest } from "@app/hooks/api/certificates/queries";
import { CustomExtensionList } from "@app/pages/cert-manager/components/CustomExtensionList";
import { UtcDateWithLocalTooltip } from "@app/pages/cert-manager/components/UtcDateWithLocalTooltip";

type Props = {
  request: TApprovalRequest;
};

const formatKeyUsageDisplay = (usage: string): string => {
  const option = KEY_USAGES_OPTIONS.find((opt) => opt.value === usage);
  return option?.label || usage;
};

const formatExtendedKeyUsageDisplay = (usage: string): string => {
  const option = EXTENDED_KEY_USAGES_OPTIONS.find((opt) => opt.value === usage);
  return option?.label || usage;
};

const formatKeyAlgorithm = (algorithm: string): string => {
  return certKeyAlgorithmToNameMap[algorithm as CertKeyAlgorithm] || algorithm;
};

const formatValidity = (ttl: string): string => {
  const match = ttl.match(/^(\d+)([dhmy])$/i);
  if (!match) return ttl;

  const value = parseInt(match[1], 10);
  const unit = match[2].toLowerCase();

  const unitMap: Record<string, string> = {
    d: value === 1 ? "day" : "days",
    h: value === 1 ? "hour" : "hours",
    m: value === 1 ? "minute" : "minutes",
    y: value === 1 ? "year" : "years"
  };

  return `${value} ${unitMap[unit] || unit}`;
};

export const CertificateDetailsSection = ({ request }: Props) => {
  const { currentOrg } = useOrganization();
  const requestData = request.requestData.requestData as CertRequestRequestData;
  const certRequest = requestData.certificateRequest;

  const { data: profile, isPending: isProfileLoading } = useGetCertificateProfileById({
    profileId: requestData.profileId
  });

  // Fetch the actual certificate request record to get all fields (including subject info and basic constraints)
  const { data: certRequestDetails } = useGetCertificateRequest(requestData.certificateRequestId);

  const isInternalCa = profile?.certificateAuthority && !profile.certificateAuthority.isExternal;
  const caId = profile?.certificateAuthority?.id;

  // An external CA sets the validity from the TTL alone, so requested dates are not what it issues.
  const isExternalCa = Boolean(profile?.certificateAuthority?.isExternal);
  const notBefore = isExternalCa ? undefined : certRequest?.notBefore;
  const notAfter = isExternalCa ? undefined : certRequest?.notAfter;
  const ttl = certRequest?.validity?.ttl;
  const hasNotAfterPassed =
    request.status === ApprovalRequestStatus.Pending &&
    Boolean(notAfter && new Date(notAfter).getTime() <= Date.now());

  const hasKeyUsages = certRequest?.keyUsages && certRequest.keyUsages.length > 0;
  const hasExtendedKeyUsages =
    certRequest?.extendedKeyUsages && certRequest.extendedKeyUsages.length > 0;

  const altNames = certRequest?.altNames ?? [];
  const hasAltNames = altNames.length > 0;

  // Use certificate request details for subject info and basic constraints (fallback to approval request data)
  const organization = certRequestDetails?.organization || certRequest?.organization;
  const organizationalUnit =
    certRequestDetails?.organizationalUnit || certRequest?.organizationalUnit;
  const country = certRequestDetails?.country || certRequest?.country;
  const state = certRequestDetails?.state || certRequest?.state;
  const locality = certRequestDetails?.locality || certRequest?.locality;
  const domainComponents = certRequestDetails?.domainComponents || certRequest?.domainComponents;
  const hasDomainComponents = Boolean(domainComponents && domainComponents.length > 0);
  const basicConstraints = certRequestDetails?.basicConstraints || certRequest?.basicConstraints;
  const metadata = certRequestDetails?.metadata || [];
  const customExtensions = certRequestDetails?.customExtensions || [];

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle role="heading" aria-level={2}>
            {isCertRenewalRequest(requestData) ? "续订请求" : "请求"} 用于{" "}
            {getRenewedCertificateName(requestData) ||
              certRequest?.altNames?.[0]?.value ||
              certRequest?.commonName ||
              "-"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-hover text-sm font-medium text-foreground-secondary">
              {(request.requesterName || "U")
                .split(" ")
                .map((n) => n[0])
                .join("")
                .slice(0, 2)
                .toUpperCase()}
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">
                {request.requesterName || "未知"}
              </p>
              <p className="text-sm text-muted">{request.requesterEmail}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle role="heading" aria-level={3}>
            <FontAwesomeIcon icon={faLock} className="text-sm text-muted" />
            证书规格
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-x-8 gap-y-3">
            {certRequest?.keyAlgorithm && (
              <div>
                <p className="text-xs text-muted">密钥算法</p>
                <p className="mt-0.5 text-sm text-foreground">
                  {formatKeyAlgorithm(certRequest.keyAlgorithm)}
                </p>
              </div>
            )}
            {certRequest?.signatureAlgorithm && (
              <div>
                <p className="text-xs text-muted">签名算法</p>
                <p className="mt-0.5 text-sm text-foreground">
                  {getAlgorithmDisplayName(certRequest.signatureAlgorithm)}
                </p>
              </div>
            )}
            {ttl && !notBefore && !notAfter && (
              <div>
                <p className="text-xs text-muted">有效期</p>
                <p className="mt-0.5 text-sm text-foreground">{formatValidity(ttl)}</p>
              </div>
            )}
            {(notBefore || notAfter) && (
              <div>
                <p className="text-xs text-muted">生效时间</p>
                <p className="mt-0.5 text-sm text-foreground">
                  {notBefore ? <UtcDateWithLocalTooltip date={notBefore} /> : "审批通过后"}
                </p>
              </div>
            )}
            {(notAfter || (notBefore && ttl)) && (
              <div>
                <p className="text-xs text-muted">有效期至</p>
                <p
                  className={`mt-0.5 text-sm ${hasNotAfterPassed ? "text-danger" : "text-foreground"}`}
                >
                  {notAfter ? (
                    <UtcDateWithLocalTooltip date={notAfter} />
                  ) : (
                    ttl && `审批后 ${formatValidity(ttl)}`
                  )}
                </p>
                {hasNotAfterPassed && (
                  <p className="mt-1 text-xs text-danger">
                    此日期已过，因此批准后不会签发证书。请拒绝该请求并要求重新提交。
                  </p>
                )}
              </div>
            )}
            <div>
              <p className="text-xs text-muted">证书颁发机构</p>
              {isProfileLoading && <Skeleton className="mt-0.5 h-4 w-24" />}
              {!isProfileLoading && isInternalCa && caId && (
                <Badge variant="outline" asChild className="mt-1">
                  <Link
                    to="/organizations/$orgId/cert-manager/ca/$caId"
                    params={{
                      orgId: currentOrg.id,
                      caId
                    }}
                  >
                    {profile?.certificateAuthority?.name || "N/A"}
                    <ExternalLinkIcon />
                  </Link>
                </Badge>
              )}
              {!isProfileLoading && !(isInternalCa && caId) && (
                <p className="mt-0.5 text-sm text-foreground">
                  {profile?.certificateAuthority?.name || "N/A"}
                </p>
              )}
            </div>
            <div>
              <p className="text-xs text-muted">证书配置文件</p>
              <p className="mt-0.5 text-sm text-foreground">{requestData.profileName}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle role="heading" aria-level={3}>
            <FontAwesomeIcon icon={faGlobe} className="text-sm text-muted" />
            主题信息
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-x-8 gap-y-3">
            {certRequest?.commonName && (
              <div>
                <p className="text-xs text-muted">通用名称 (CN)</p>
                <p className="mt-0.5 text-sm text-foreground">{certRequest.commonName}</p>
              </div>
            )}
            {organization && (
              <div>
                <p className="text-xs text-muted">组织 (O)</p>
                <p className="mt-0.5 text-sm text-foreground">{organization}</p>
              </div>
            )}
            {organizationalUnit && (
              <div>
                <p className="text-xs text-muted">组织单位 (OU)</p>
                <p className="mt-0.5 text-sm text-foreground">{organizationalUnit}</p>
              </div>
            )}
            {country && (
              <div>
                <p className="text-xs text-muted">国家/地区 (C)</p>
                <p className="mt-0.5 text-sm text-foreground">{country}</p>
              </div>
            )}
            {state && (
              <div>
                <p className="text-xs text-muted">州/省 (ST)</p>
                <p className="mt-0.5 text-sm text-foreground">{state}</p>
              </div>
            )}
            {locality && (
              <div>
                <p className="text-xs text-muted">城市/地区 (L)</p>
                <p className="mt-0.5 text-sm text-foreground">{locality}</p>
              </div>
            )}
          </div>

          {hasDomainComponents && (
            <div className="mt-4 border-t border-border-control pt-4">
              <p className="mb-3 text-xs text-muted">域组件 (DC)</p>
              <div className="flex flex-wrap gap-2">
                {domainComponents!.map((dc) => (
                  <span
                    key={dc}
                    className="rounded bg-surface-hover px-2.5 py-1 text-sm text-foreground-secondary"
                  >
                    {dc}
                  </span>
                ))}
              </div>
            </div>
          )}

          {hasAltNames && (
            <div className="mt-4 border-t border-border-control pt-4">
              <p className="mb-3 text-xs text-muted">主题备用名称 (SANs)</p>
              <div className="flex flex-wrap gap-2">
                {altNames.map((san: { type: string; value: string }) => (
                  <span
                    key={`${san.type}-${san.value}`}
                    className="rounded bg-surface-hover px-2.5 py-1 text-sm text-foreground-secondary"
                  >
                    <span className="text-muted">
                      {formatSANType(san.type as CertSubjectAlternativeNameType)}:
                    </span>{" "}
                    {san.value}
                  </span>
                ))}
              </div>
            </div>
          )}

          {!certRequest?.commonName &&
            !organization &&
            !organizationalUnit &&
            !country &&
            !state &&
            !locality &&
            !hasDomainComponents &&
            !hasAltNames && <p className="text-sm text-muted">未指定主题信息</p>}
        </CardContent>
      </Card>

      {customExtensions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle role="heading" aria-level={3}>
              <FontAwesomeIcon icon={faPuzzlePiece} className="text-sm text-muted" />
              自定义扩展
            </CardTitle>
          </CardHeader>
          <CardContent>
            <CustomExtensionList extensions={customExtensions} />
          </CardContent>
        </Card>
      )}

      {basicConstraints?.isCA && (
        <Card>
          <CardHeader>
            <CardTitle role="heading" aria-level={3}>
              <FontAwesomeIcon icon={faShieldHalved} className="text-sm text-muted" />
              基本约束
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-x-8 gap-y-3">
              <div>
                <p className="text-xs text-muted">证书颁发机构</p>
                <p className="mt-0.5 text-sm text-foreground">是（CA 证书）</p>
              </div>
              {basicConstraints.pathLength !== undefined && (
                <div>
                  <p className="text-xs text-muted">路径长度</p>
                  <p className="mt-0.5 text-sm text-foreground">{basicConstraints.pathLength}</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {(hasKeyUsages || hasExtendedKeyUsages) && (
        <Card>
          <CardHeader>
            <CardTitle role="heading" aria-level={3}>
              <FontAwesomeIcon icon={faKey} className="text-sm text-muted" />
              密钥用途
            </CardTitle>
          </CardHeader>
          <CardContent>
            {hasKeyUsages && certRequest?.keyUsages && (
              <div className="mb-4">
                <p className="mb-3 text-xs text-muted">密钥用途</p>
                <div className="flex flex-wrap gap-2">
                  {certRequest.keyUsages.map((usage: string) => (
                    <span
                      key={usage}
                      className="rounded bg-surface-hover px-2.5 py-1 text-sm text-foreground-secondary"
                    >
                      {formatKeyUsageDisplay(usage)}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {hasExtendedKeyUsages && certRequest?.extendedKeyUsages && (
              <div className={hasKeyUsages ? "border-t border-border-control pt-4" : ""}>
                <p className="mb-3 text-xs text-muted">扩展密钥用途</p>
                <div className="flex flex-wrap gap-2">
                  {certRequest.extendedKeyUsages.map((usage: string) => (
                    <span
                      key={usage}
                      className="rounded bg-surface-hover px-2.5 py-1 text-sm text-foreground-secondary"
                    >
                      {formatExtendedKeyUsageDisplay(usage)}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle role="heading" aria-level={3}>
            <FontAwesomeIcon icon={faTags} className="text-sm text-muted" />
            元数据
          </CardTitle>
        </CardHeader>
        <CardContent>
          {metadata.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {metadata.map((item: { key: string; value?: string }) =>
                item.value ? (
                  <ButtonGroup className="max-w-full min-w-0" key={`${item.key}=${item.value}`}>
                    <Badge isTruncatable className="max-w-[12rem] shrink-0">
                      <span>{item.key}</span>
                    </Badge>
                    <Badge variant="outline" isTruncatable>
                      <span>{item.value}</span>
                    </Badge>
                  </ButtonGroup>
                ) : (
                  <Badge key={item.key} isTruncatable>
                    <span>{item.key}</span>
                  </Badge>
                )
              )}
            </div>
          ) : (
            <p className="text-sm text-muted">此请求未附加任何元数据。</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
