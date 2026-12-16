import { format } from "date-fns";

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
import { PKI_DISCOVERY_TYPE_MAP } from "@app/helpers/pkiDiscovery";
import { TPkiDiscovery } from "@app/hooks/api";
import { getDiscoveryStatusBadge } from "@app/pages/cert-manager/pki-discovery-utils";

type Props = {
  discovery: TPkiDiscovery;
};

export const DiscoveryDetailsSection = ({ discovery }: Props) => {
  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle>详情</CardTitle>
        <CardDescription>发现任务配置</CardDescription>
      </CardHeader>
      <CardContent>
        <DetailGroup>
          <Detail>
            <DetailLabel>名称</DetailLabel>
            <DetailValue>{discovery.name}</DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>类型</DetailLabel>
            <DetailValue>
              {PKI_DISCOVERY_TYPE_MAP[discovery.discoveryType]?.name ?? discovery.discoveryType}
            </DetailValue>
          </Detail>
          {discovery.description && (
            <Detail>
              <DetailLabel>描述</DetailLabel>
              <DetailValue>{discovery.description}</DetailValue>
            </Detail>
          )}
          <Detail>
            <DetailLabel>状态</DetailLabel>
            <DetailValue>
              {getDiscoveryStatusBadge(discovery.lastScanStatus, discovery.isActive)}
            </DetailValue>
          </Detail>
          {discovery.lastScanMessage && (
            <Detail>
              <DetailLabel>上次扫描结果</DetailLabel>
              <DetailValue className="text-sm text-warning">
                {discovery.lastScanMessage}
              </DetailValue>
            </Detail>
          )}
          {discovery.gatewayName && (
            <Detail>
              <DetailLabel>网关</DetailLabel>
              <DetailValue>{discovery.gatewayName}</DetailValue>
            </Detail>
          )}
          {discovery.gatewayPoolName && (
            <Detail>
              <DetailLabel>网关池</DetailLabel>
              <DetailValue>{discovery.gatewayPoolName}</DetailValue>
            </Detail>
          )}
          <Detail>
            <DetailLabel>上次扫描时间</DetailLabel>
            <DetailValue>
              {discovery.lastScannedAt
                ? format(new Date(discovery.lastScannedAt), "MMM dd, yyyy HH:mm")
                : "从不"}
            </DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>自动扫描</DetailLabel>
            <DetailValue>
              {discovery.isAutoScanEnabled ? (
                <Badge variant="success">已启用</Badge>
              ) : (
                <Badge variant="neutral">已禁用</Badge>
              )}
            </DetailValue>
          </Detail>
          {discovery.isAutoScanEnabled && discovery.scanIntervalDays && (
            <Detail>
              <DetailLabel>扫描间隔</DetailLabel>
              <DetailValue>
                每 {discovery.scanIntervalDays} 天{discovery.scanIntervalDays > 1 ? "s" : ""}
              </DetailValue>
            </Detail>
          )}
        </DetailGroup>
      </CardContent>
    </Card>
  );
};
