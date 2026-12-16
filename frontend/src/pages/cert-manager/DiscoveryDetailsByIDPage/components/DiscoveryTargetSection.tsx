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
  DetailValue,
  OverflowBadgeList
} from "@app/components/v3";
import { PkiDiscoveryType, TPkiDiscovery } from "@app/hooks/api";
import { WindowsCertificateStoreLabels } from "@app/hooks/api/pkiDiscovery/types";
import { getItemLabel, parsePorts } from "@app/pages/cert-manager/pki-discovery-utils";

type Props = {
  discovery: TPkiDiscovery;
};

const LinuxServerTargetSection = ({ discovery }: Props) => {
  const { targetConfig } = discovery;
  const connectionsById = new Map((discovery.connections ?? []).map((c) => [c.id, c.name]));
  const connectionIds = targetConfig.connectionIds ?? [];

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle>目标配置</CardTitle>
        <CardDescription>此发现作业扫描的服务器和文件夹</CardDescription>
      </CardHeader>
      <CardContent>
        <DetailGroup>
          <Detail>
            <DetailLabel>SSH 连接</DetailLabel>
            <DetailValue>
              <OverflowBadgeList
                items={connectionIds}
                getKey={(id) => id}
                getLabel={(id) => connectionsById.get(id) ?? "Deleted connection"}
              />
            </DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>搜索文件夹</DetailLabel>
            <DetailValue>
              <OverflowBadgeList
                items={targetConfig.searchFolderPaths ?? []}
                getKey={getItemLabel}
                getLabel={getItemLabel}
              />
            </DetailValue>
          </Detail>
          {Boolean(targetConfig.skipFolderPaths?.length) && (
            <Detail>
              <DetailLabel>跳过文件夹</DetailLabel>
              <DetailValue>
                <OverflowBadgeList
                  items={targetConfig.skipFolderPaths ?? []}
                  getKey={getItemLabel}
                  getLabel={getItemLabel}
                />
              </DetailValue>
            </Detail>
          )}
          <Detail>
            <DetailLabel>文件夹深度</DetailLabel>
            <DetailValue>{targetConfig.maxFolderDepth}</DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>包含信任库和 CA 证书包</DetailLabel>
            <DetailValue>
              <Badge variant={targetConfig.importStandaloneCaCertificates ? "success" : "neutral"}>
                {targetConfig.importStandaloneCaCertificates ? "已启用" : "已禁用"}
              </Badge>
            </DetailValue>
          </Detail>
        </DetailGroup>
      </CardContent>
    </Card>
  );
};

const WindowsServerTargetSection = ({ discovery }: Props) => {
  const { targetConfig } = discovery;
  const connectionsById = new Map((discovery.connections ?? []).map((c) => [c.id, c.name]));

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle>目标配置</CardTitle>
        <CardDescription>
          此发现作业扫描的服务器和证书存储区
        </CardDescription>
      </CardHeader>
      <CardContent>
        <DetailGroup>
          <Detail>
            <DetailLabel>Windows (WinRM) 连接</DetailLabel>
            <DetailValue>
              <OverflowBadgeList
                items={targetConfig.connectionIds ?? []}
                getKey={(id) => id}
                getLabel={(id) => connectionsById.get(id) ?? "Deleted connection"}
              />
            </DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>证书存储区</DetailLabel>
            <DetailValue>
              <div className="flex flex-wrap gap-1">
                {(targetConfig.certificateStores ?? []).map((store) => (
                  <Badge key={store} variant="neutral">
                    {WindowsCertificateStoreLabels[store] ?? store}
                  </Badge>
                ))}
              </div>
            </DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>包含 CA 证书</DetailLabel>
            <DetailValue>
              <Badge variant={targetConfig.importStandaloneCaCertificates ? "success" : "neutral"}>
                {targetConfig.importStandaloneCaCertificates ? "已启用" : "已禁用"}
              </Badge>
            </DetailValue>
          </Detail>
        </DetailGroup>
      </CardContent>
    </Card>
  );
};

const KubernetesTargetSection = ({ discovery }: Props) => {
  const { targetConfig } = discovery;
  const connectionsById = new Map((discovery.connections ?? []).map((c) => [c.id, c.name]));
  const namespaces = targetConfig.namespaces ?? [];

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle>目标配置</CardTitle>
        <CardDescription>此发现任务扫描的集群和命名空间</CardDescription>
      </CardHeader>
      <CardContent>
        <DetailGroup>
          <Detail>
            <DetailLabel>Kubernetes 连接</DetailLabel>
            <DetailValue>
              <OverflowBadgeList
                items={targetConfig.connectionIds ?? []}
                getKey={(id) => id}
                getLabel={(id) => connectionsById.get(id) ?? "Deleted connection"}
              />
            </DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>命名空间</DetailLabel>
            <DetailValue>
              {namespaces.length ? (
                <OverflowBadgeList
                  items={namespaces}
                  getKey={getItemLabel}
                  getLabel={getItemLabel}
                />
              ) : (
                <Badge variant="neutral">所有命名空间</Badge>
              )}
            </DetailValue>
          </Detail>
        </DetailGroup>
      </CardContent>
    </Card>
  );
};

export const DiscoveryTargetSection = ({ discovery }: Props) => {
  if (discovery.discoveryType === PkiDiscoveryType.Kubernetes) {
    return <KubernetesTargetSection discovery={discovery} />;
  }
  if (discovery.discoveryType === PkiDiscoveryType.LinuxServer) {
    return <LinuxServerTargetSection discovery={discovery} />;
  }
  if (discovery.discoveryType === PkiDiscoveryType.WindowsServer) {
    return <WindowsServerTargetSection discovery={discovery} />;
  }

  const { targetConfig } = discovery;
  const { ports: portsStr } = targetConfig;
  const domains = targetConfig.domains || [];
  const ipRanges = targetConfig.ipRanges || [];

  const ports = parsePorts(portsStr);

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle>目标配置</CardTitle>
        <CardDescription>此发现任务扫描的目标</CardDescription>
      </CardHeader>
      <CardContent>
        <DetailGroup>
          {domains.length > 0 && (
            <Detail>
              <DetailLabel>域名</DetailLabel>
              <DetailValue>
                <div className="flex flex-wrap gap-1">
                  {domains.map((domain) => (
                    <Badge key={domain} variant="neutral">
                      {domain}
                    </Badge>
                  ))}
                </div>
              </DetailValue>
            </Detail>
          )}
          {ipRanges.length > 0 && (
            <Detail>
              <DetailLabel>IP 范围</DetailLabel>
              <DetailValue>
                <div className="flex flex-wrap gap-1">
                  {ipRanges.map((range) => (
                    <Badge key={range} variant="neutral">
                      {range}
                    </Badge>
                  ))}
                </div>
              </DetailValue>
            </Detail>
          )}
          <Detail>
            <DetailLabel>端口</DetailLabel>
            <DetailValue>
              <div className="flex flex-wrap gap-1">
                {ports.length === 0 ? (
                  <Badge variant="neutral">443</Badge>
                ) : (
                  ports.map((port) => (
                    <Badge key={port} variant="neutral">
                      {port}
                    </Badge>
                  ))
                )}
              </div>
            </DetailValue>
          </Detail>
        </DetailGroup>
      </CardContent>
    </Card>
  );
};
