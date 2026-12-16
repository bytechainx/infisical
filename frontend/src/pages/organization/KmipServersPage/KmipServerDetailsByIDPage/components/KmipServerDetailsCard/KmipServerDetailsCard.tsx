import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { format } from "date-fns";
import { CheckIcon, ClipboardListIcon, PencilIcon, TriangleAlertIcon } from "lucide-react";

import { copyToClipboardOrNotify } from "@app/components/notifications";
import { OrgPermissionCan } from "@app/components/permissions";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Detail,
  DetailGroup,
  DetailGroupHeader,
  DetailLabel,
  DetailValue,
  IconButton,
  Separator,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useOrganization } from "@app/context";
import {
  OrgKmipServerPermissionActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import { useTimedReset } from "@app/hooks";
import { certKeyAlgorithmToNameMap } from "@app/hooks/api/certificates/constants";
import { CertKeyAlgorithm } from "@app/hooks/api/certificates/enums";
import {
  TKmipServerAuthMethodView,
  TKmipServerWithAuthMethod
} from "@app/hooks/api/kmipServers/types";

import { KmipServerAuthMethodModal } from "../KmipServerAuthMethod/KmipServerAuthMethodModal";
import { KmipServerCertConfigModal } from "../KmipServerCertConfig/KmipServerCertConfigModal";

const AuthMethodBadge = ({ method }: { method: TKmipServerAuthMethodView["method"] }) => {
  if (method === "aws") return <Badge variant="info">AWS 认证</Badge>;
  if (method === "token") return <Badge variant="info">令牌认证</Badge>;
  return <Badge variant="warning">机器身份</Badge>;
};

export const KmipServerDetailsCard = ({ kmipServer }: Props) => {
  const [, isCopyingId, setCopyTextId] = useTimedReset<string>({
    initialState: "Copy ID to clipboard"
  });
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [certConfigModalOpen, setCertConfigModalOpen] = useState(false);
  const { currentOrg } = useOrganization();
  const orgId = currentOrg?.id || "";

  const { authMethod } = kmipServer;
  const isIdentityServer = authMethod.method === "identity";

  return (
    <>
      <Card className="w-full">
        <CardHeader className="border-b">
          <CardTitle>详情</CardTitle>
        </CardHeader>
        <CardContent>
          <DetailGroup>
            <DetailGroupHeader>常规</DetailGroupHeader>
            <Detail>
              <DetailLabel>ID</DetailLabel>
              <DetailValue className="flex items-center gap-x-1">
                <span className="font-mono text-xs">{kmipServer.id}</span>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <IconButton
                      aria-label="复制 KMIP 服务器 ID"
                      onClick={async () => {
                        if (!(await copyToClipboardOrNotify(kmipServer.id))) return;
                        setCopyTextId("Copied");
                      }}
                      variant="ghost"
                      size="xs"
                    >
                      {isCopyingId ? <CheckIcon /> : <ClipboardListIcon className="text-label" />}
                    </IconButton>
                  </TooltipTrigger>
                  <TooltipContent>复制 KMIP 服务器 ID 到剪贴板</TooltipContent>
                </Tooltip>
              </DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>名称</DetailLabel>
              <DetailValue>{kmipServer.name}</DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>已创建</DetailLabel>
              <DetailValue>{format(new Date(kmipServer.createdAt), "PPpp")}</DetailValue>
            </Detail>
          </DetailGroup>
          {!isIdentityServer && (
            <>
              <Separator className="my-4" />
              <DetailGroup>
                <DetailGroupHeader className="flex items-center justify-between">
                  证书配置
                  <OrgPermissionCan
                    I={OrgKmipServerPermissionActions.EditKmipServers}
                    a={OrgPermissionSubjects.KmipServer}
                  >
                    {(isAllowed) => (
                      <IconButton
                        size="xs"
                        variant="ghost-muted"
                        aria-label="编辑证书配置"
                        isDisabled={!isAllowed}
                        onClick={() => setCertConfigModalOpen(true)}
                      >
                        <PencilIcon />
                      </IconButton>
                    )}
                  </OrgPermissionCan>
                </DetailGroupHeader>
                <Detail>
                  <DetailLabel>主机名 / IP</DetailLabel>
                  <DetailValue>
                    {kmipServer.hostnamesOrIps || <span className="text-muted">&mdash;</span>}
                  </DetailValue>
                </Detail>
                <Detail>
                  <DetailLabel>证书 TTL</DetailLabel>
                  <DetailValue>{kmipServer.ttl || "1y"}</DetailValue>
                </Detail>
                <Detail>
                  <DetailLabel>密钥算法</DetailLabel>
                  <DetailValue>
                    {certKeyAlgorithmToNameMap[
                      (kmipServer.keyAlgorithm as CertKeyAlgorithm) || CertKeyAlgorithm.RSA_2048
                    ] ?? kmipServer.keyAlgorithm}
                  </DetailValue>
                </Detail>
              </DetailGroup>
            </>
          )}
          <Separator className="my-4" />
          <DetailGroup>
            <DetailGroupHeader className="flex items-center justify-between">
              认证
              {!isIdentityServer && (
                <OrgPermissionCan
                  I={OrgKmipServerPermissionActions.EditKmipServers}
                  a={OrgPermissionSubjects.KmipServer}
                >
                  {(isAllowed) => (
                    <IconButton
                      size="xs"
                      variant="ghost-muted"
                      aria-label="编辑身份验证方式"
                      isDisabled={!isAllowed}
                      onClick={() => setAuthModalOpen(true)}
                    >
                      <PencilIcon />
                    </IconButton>
                  )}
                </OrgPermissionCan>
              )}
            </DetailGroupHeader>
            {isIdentityServer && (
              <Alert variant="warning">
                <TriangleAlertIcon />
                <AlertTitle>已通过机器身份认证（旧版）</AlertTitle>
                <AlertDescription>
                  <p>
                    此 KMIP 服务器仍在使用机器身份。建议创建一个新的 KMIP 服务器。
                  </p>
                  <Link
                    to="/organizations/$orgId/projects/kms/kmip-servers"
                    params={{ orgId }}
                    className="underline underline-offset-4"
                  >
                    创建新的 KMIP 服务器
                  </Link>
                </AlertDescription>
              </Alert>
            )}
            {!isIdentityServer && (
              <Detail>
                <DetailLabel>方式</DetailLabel>
                <DetailValue>
                  <AuthMethodBadge method={authMethod.method} />
                </DetailValue>
              </Detail>
            )}
            {authMethod.method === "aws" && (
              <>
                <Detail>
                  <DetailLabel>允许的主体 ARN</DetailLabel>
                  <DetailValue>
                    {authMethod.config.allowedPrincipalArns || (
                      <span className="text-muted">&mdash;</span>
                    )}
                  </DetailValue>
                </Detail>
                <Detail>
                  <DetailLabel>允许的账户 ID</DetailLabel>
                  <DetailValue>
                    {authMethod.config.allowedAccountIds || (
                      <span className="text-muted">&mdash;</span>
                    )}
                  </DetailValue>
                </Detail>
              </>
            )}
            {authMethod.method === "identity" && authMethod.config.identityName && (
              <Detail>
                <DetailLabel>机器身份</DetailLabel>
                <DetailValue>{authMethod.config.identityName}</DetailValue>
              </Detail>
            )}
          </DetailGroup>
        </CardContent>
      </Card>

      {!isIdentityServer && (
        <>
          <KmipServerAuthMethodModal
            isOpen={authModalOpen}
            onOpenChange={setAuthModalOpen}
            kmipServerId={kmipServer.id}
            currentMethod={authMethod}
          />
          <KmipServerCertConfigModal
            isOpen={certConfigModalOpen}
            onOpenChange={setCertConfigModalOpen}
            kmipServer={kmipServer}
          />
        </>
      )}
    </>
  );
};

type Props = {
  kmipServer: TKmipServerWithAuthMethod;
};
