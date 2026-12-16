import { ReactNode } from "react";
import { useFormContext } from "react-hook-form";
import { useQuery } from "@tanstack/react-query";

import {
  Badge,
  Detail,
  DetailGroup,
  DetailGroupHeader,
  DetailLabel,
  DetailValue,
  OverflowBadgeList
} from "@app/components/v3";
import { PKI_DISCOVERY_TYPE_MAP } from "@app/helpers/pkiDiscovery";
import { gatewayPoolsQueryKeys } from "@app/hooks/api/gateway-pools/queries";
import { gatewaysQueryKeys } from "@app/hooks/api/gateways/queries";
import { PkiDiscoveryType, WindowsCertificateStoreLabels } from "@app/hooks/api/pkiDiscovery/types";
import { getItemLabel } from "@app/pages/cert-manager/pki-discovery-utils";

import { parseTargets, TDiscoveryJobForm } from "./discovery-job-form-schema";
import { SCAN_INTERVAL_OPTIONS } from "./DiscoveryDetailsFields";

const ReviewDetail = ({ label, children }: { label: string; children?: ReactNode }) => (
  <Detail>
    <DetailLabel>{label}</DetailLabel>
    <DetailValue>{children || <span className="text-muted">无</span>}</DetailValue>
  </Detail>
);

const ReviewBadgesDetail = ({ label, items }: { label: string; items: string[] }) => (
  <Detail className="w-full min-w-0">
    <DetailLabel>{label}</DetailLabel>
    <DetailValue>
      {items.length ? (
        <OverflowBadgeList items={items} getKey={getItemLabel} getLabel={getItemLabel} />
      ) : (
        <span className="text-muted">无</span>
      )}
    </DetailValue>
  </Detail>
);

const ReviewGroup = ({ title, children }: { title: string; children: ReactNode }) => (
  <DetailGroup>
    <DetailGroupHeader className="border-b border-border pb-2">{title}</DetailGroupHeader>
    <div className="flex flex-wrap gap-x-8 gap-y-4">{children}</div>
  </DetailGroup>
);

export const DiscoveryReviewFields = () => {
  const { watch } = useFormContext<TDiscoveryJobForm>();
  const values = watch();

  const isNetwork = values.discoveryType === PkiDiscoveryType.Network;
  const { data: gateways } = useQuery({
    ...gatewaysQueryKeys.list(),
    enabled: isNetwork && Boolean(values.gatewayId)
  });
  const { data: pools } = useQuery({
    ...gatewayPoolsQueryKeys.list(),
    enabled: isNetwork && Boolean(values.gatewayPoolId)
  });

  let gatewayLabel: string | undefined;
  if (isNetwork) {
    if (values.gatewayPoolId) {
      gatewayLabel =
        pools?.find((pool) => pool.id === values.gatewayPoolId)?.name ?? "Gateway pool";
    } else if (values.gatewayId) {
      gatewayLabel =
        gateways?.find((gateway) => gateway.id === values.gatewayId)?.name ?? "Gateway";
    }
  }

  const networkTargets =
    values.discoveryType === PkiDiscoveryType.Network ? parseTargets(values.targets) : null;

  const scheduleLabel = values.isAutoScanEnabled
    ? SCAN_INTERVAL_OPTIONS.find((option) => option.value === values.scanIntervalDays)?.label
    : "Manual only";

  return (
    <div className="mb-4 flex flex-col gap-y-8">
      {values.discoveryType === PkiDiscoveryType.Network && (
        <ReviewGroup title="目标">
          <ReviewBadgesDetail label="域名" items={networkTargets?.domains ?? []} />
          <ReviewBadgesDetail label="IP 范围" items={networkTargets?.ipRanges ?? []} />
          <ReviewDetail label="端口">{values.ports}</ReviewDetail>
          <ReviewDetail label="网关">{gatewayLabel}</ReviewDetail>
        </ReviewGroup>
      )}
      {values.discoveryType === PkiDiscoveryType.LinuxServer && (
        <>
          <ReviewGroup title="主机">
            <ReviewBadgesDetail
              label="SSH 连接"
              items={values.connections.map((connection) => connection.name)}
            />
          </ReviewGroup>
          <ReviewGroup title="查找位置">
            <ReviewBadgesDetail label="搜索文件夹" items={values.searchFolderPaths} />
            <ReviewBadgesDetail label="跳过文件夹" items={values.skipFolderPaths} />
          </ReviewGroup>
          <ReviewGroup title="选项">
            <ReviewDetail label="文件夹深度">{String(values.maxFolderDepth)}</ReviewDetail>
            <ReviewDetail label="包含信任库和 CA 证书包">
              <Badge variant={values.importStandaloneCaCertificates ? "success" : "neutral"}>
                {values.importStandaloneCaCertificates ? "已启用" : "已禁用"}
              </Badge>
            </ReviewDetail>
          </ReviewGroup>
        </>
      )}
      {values.discoveryType === PkiDiscoveryType.WindowsServer && (
        <>
          <ReviewGroup title="主机">
            <ReviewBadgesDetail
              label="Windows (WinRM) 连接"
              items={values.connections.map((connection) => connection.name)}
            />
          </ReviewGroup>
          <ReviewGroup title="存储">
            <ReviewBadgesDetail
              label="证书存储区"
              items={values.certificateStores.map((store) => WindowsCertificateStoreLabels[store])}
            />
            <ReviewDetail label="包含 CA 证书">
              <Badge variant={values.importStandaloneCaCertificates ? "success" : "neutral"}>
                {values.importStandaloneCaCertificates ? "已启用" : "已禁用"}
              </Badge>
            </ReviewDetail>
          </ReviewGroup>
        </>
      )}
      {values.discoveryType === PkiDiscoveryType.Kubernetes && (
        <>
          <ReviewGroup title="集群">
            <ReviewBadgesDetail
              label="Kubernetes 连接"
              items={values.connections.map((connection) => connection.name)}
            />
          </ReviewGroup>
          <ReviewGroup title="命名空间">
            {values.namespaces.length ? (
              <ReviewBadgesDetail label="命名空间" items={values.namespaces} />
            ) : (
              <ReviewDetail label="命名空间">所有命名空间</ReviewDetail>
            )}
          </ReviewGroup>
        </>
      )}
      <ReviewGroup title="详情">
        <ReviewDetail label="类型">
          {PKI_DISCOVERY_TYPE_MAP[values.discoveryType].name}
        </ReviewDetail>
        <ReviewDetail label="名称">{values.name}</ReviewDetail>
        <ReviewDetail label="定时计划">{scheduleLabel}</ReviewDetail>
        <ReviewDetail label="描述">{values.description}</ReviewDetail>
      </ReviewGroup>
    </div>
  );
};
