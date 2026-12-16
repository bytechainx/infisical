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
import {
  PkiCertificateFileFormatLabels,
  PkiInstallationLocationType,
  TPkiInstallation
} from "@app/hooks/api";
import { WindowsCertificateStoreLabels } from "@app/hooks/api/pkiDiscovery/types";
import {
  getKeystoreStatusBadge,
  getStorePath,
  isHostFileInstallation,
  isKubernetesSecretInstallation,
  isStoreInstallation
} from "@app/pages/cert-manager/pki-discovery-utils";

type Props = {
  installation: TPkiInstallation;
};

export const InstallationDetailsSection = ({ installation }: Props) => {
  const { locationDetails } = installation;
  const endpoint = locationDetails.fqdn || locationDetails.ipAddress;
  const isHostFile = isHostFileInstallation(installation);
  const isStore = isStoreInstallation(installation);
  const isKubernetesSecret = isKubernetesSecretInstallation(installation);
  const isKeystore = installation.locationType === PkiInstallationLocationType.Keystore;

  return (
    <div className="flex w-full flex-col gap-5">
      <Card>
        <CardHeader className="border-b">
          <CardTitle>详情</CardTitle>
          <CardDescription>安装信息</CardDescription>
        </CardHeader>
        <CardContent>
          <DetailGroup>
            <Detail>
              <DetailLabel>名称</DetailLabel>
              <DetailValue>
                {installation.name || <span className="text-muted">-</span>}
              </DetailValue>
            </Detail>
            {isStore && (
              <>
                <Detail>
                  <DetailLabel>主机</DetailLabel>
                  <DetailValue>
                    {locationDetails.hostname || <span className="text-muted">-</span>}
                  </DetailValue>
                </Detail>
                <Detail>
                  <DetailLabel>地址</DetailLabel>
                  <DetailValue>
                    {locationDetails.hostIdentifier || <span className="text-muted">-</span>}
                  </DetailValue>
                </Detail>
                <Detail>
                  <DetailLabel>证书存储</DetailLabel>
                  <DetailValue>
                    {(locationDetails.storeName &&
                      WindowsCertificateStoreLabels[locationDetails.storeName]) ||
                      locationDetails.storeName}
                  </DetailValue>
                </Detail>
                <Detail>
                  <DetailLabel>路径</DetailLabel>
                  <DetailValue className="font-mono break-all">
                    {getStorePath(installation)}
                  </DetailValue>
                </Detail>
                <Detail>
                  <DetailLabel>私钥</DetailLabel>
                  <DetailValue>
                    {locationDetails.hasPrivateKey ? "存在" : "不存在"}
                  </DetailValue>
                </Detail>
                <Detail>
                  <DetailLabel>连接</DetailLabel>
                  <DetailValue>
                    {installation.connection?.name || <span className="text-muted">-</span>}
                  </DetailValue>
                </Detail>
              </>
            )}
            {isKubernetesSecret && (
              <>
                <Detail>
                  <DetailLabel>集群</DetailLabel>
                  <DetailValue>
                    {locationDetails.clusterName || <span className="text-muted">-</span>}
                  </DetailValue>
                </Detail>
                <Detail>
                  <DetailLabel>集群 ID</DetailLabel>
                  <DetailValue className="font-mono break-all">
                    {locationDetails.clusterId}
                  </DetailValue>
                </Detail>
                <Detail>
                  <DetailLabel>命名空间</DetailLabel>
                  <DetailValue className="font-mono break-all">
                    {locationDetails.namespace}
                  </DetailValue>
                </Detail>
                <Detail>
                  <DetailLabel>密钥</DetailLabel>
                  <DetailValue className="font-mono break-all">
                    {locationDetails.secretName}
                  </DetailValue>
                </Detail>
                <Detail>
                  <DetailLabel>连接</DetailLabel>
                  <DetailValue>
                    {installation.connection?.name || <span className="text-muted">-</span>}
                  </DetailValue>
                </Detail>
              </>
            )}
            {isHostFile && (
              <>
                <Detail>
                  <DetailLabel>主机</DetailLabel>
                  <DetailValue>
                    {locationDetails.hostname || <span className="text-muted">-</span>}
                  </DetailValue>
                </Detail>
                <Detail>
                  <DetailLabel>地址</DetailLabel>
                  <DetailValue>
                    {locationDetails.hostIdentifier || <span className="text-muted">-</span>}
                  </DetailValue>
                </Detail>
                <Detail>
                  <DetailLabel>路径</DetailLabel>
                  <DetailValue className="font-mono break-all">
                    {locationDetails.filePath}
                  </DetailValue>
                </Detail>
                <Detail>
                  <DetailLabel>连接</DetailLabel>
                  <DetailValue>
                    {installation.connection?.name || <span className="text-muted">-</span>}
                  </DetailValue>
                </Detail>
                {locationDetails.format && (
                  <Detail>
                    <DetailLabel>格式</DetailLabel>
                    <DetailValue>
                      {PkiCertificateFileFormatLabels[locationDetails.format]}
                    </DetailValue>
                  </Detail>
                )}
              </>
            )}
            {isKeystore && (
              <Detail>
                <DetailLabel>密钥库密码</DetailLabel>
                <DetailValue>
                  {getKeystoreStatusBadge(installation) ??
                    (installation.hasKeystorePassword ? (
                      <Badge variant="success">设置</Badge>
                    ) : (
                      <span className="text-muted">不需要</span>
                    ))}
                </DetailValue>
              </Detail>
            )}
            {endpoint && !isHostFile && !isStore && (
              <Detail>
                <DetailLabel>端点</DetailLabel>
                <DetailValue>
                  {endpoint}
                  {locationDetails.port ? `:${locationDetails.port}` : ""}
                </DetailValue>
              </Detail>
            )}
            {locationDetails.gatewayName ? (
              <Detail>
                <DetailLabel>网关</DetailLabel>
                <DetailValue>{locationDetails.gatewayName}</DetailValue>
              </Detail>
            ) : null}
            <Detail>
              <DetailLabel>最近发现方</DetailLabel>
              <DetailValue>
                {installation.discoveryName || <span className="text-muted">-</span>}
              </DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>上次在线</DetailLabel>
              <DetailValue>
                {format(new Date(installation.lastSeenAt), "MMM dd, yyyy HH:mm")}
              </DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>首次出现时间</DetailLabel>
              <DetailValue>
                {format(new Date(installation.createdAt), "MMM dd, yyyy HH:mm")}
              </DetailValue>
            </Detail>
          </DetailGroup>
        </CardContent>
      </Card>
    </div>
  );
};
