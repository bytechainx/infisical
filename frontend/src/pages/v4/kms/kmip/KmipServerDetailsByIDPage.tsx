import { type ReactNode, useEffect, useRef, useState } from "react";
import { Alert } from "@infisical/cipher/ui/alert";
import { Button } from "@infisical/cipher/ui/button";
import { Card } from "@infisical/cipher/ui/card";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Icon } from "@infisical/cipher/ui/icon";
import { DetailLayout, Stack } from "@infisical/cipher/ui/layout";
import { DataList } from "@infisical/cipher/ui/list";
import { Loader } from "@infisical/cipher/ui/loader";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { TooltipProvider } from "@infisical/cipher/ui/tooltip";
import { useParams } from "@tanstack/react-router";

import { PageTitle } from "@app/components/PageTitle";
import {
  OrgKmipServerPermissionActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import { IdentityAuthMethod } from "@app/hooks/api/identities/enums";
import type { TKmipServerWithAuthMethod } from "@app/hooks/api/kmipServers/types";

import { Dash } from "../../access/org/detail-parts";
import { useOrgId, useOrgPermission } from "../../access/permissions";
import { formatDateTime } from "../../access/roles";
import { failed, toast } from "../../access/toast";
import { AccessRestricted, EditDetailsButton, orgPermission, RESTRICTED } from "../../access/ui";
import { copyText } from "../../clipboard";
import { ProviderLabel, providerOf } from "../../components/provider-label";
import { useV4Adapter } from "../../data/adapters";
import type { KmipEnrollment } from "../../data/kmip/contract";
import { useGo } from "../../links";
import { TruncatedValue } from "../../networking/truncated-value";
import { ConnectClientsCard, DeployCard } from "./deploy-card";
import {
  AuthMethodDialog,
  CertConfigDialog,
  DeleteKmipServerDialog,
  RevokeKmipServerDialog
} from "./server-dialogs";
import { errorStatus, KMIP_SERVER_DOCS, keyAlgorithmName, kmipLinks } from "./shared";

import css from "./kmip.module.css";

const methodLabel = { aws: "AWS auth", token: "Token auth", identity: "Machine identity" };

const useEnrollment = (server: TKmipServerWithAuthMethod | undefined) => {
  const generate = useV4Adapter("kmip").useGenerateEnrollmentToken();
  const [enrollment, setEnrollment] = useState<KmipEnrollment | null>(null);
  const [minting, setMinting] = useState(false);
  const revision = useRef(0);
  const clear = () => {
    revision.current += 1;
    setEnrollment(null);
  };
  useEffect(clear, [server?.id, server?.authMethod.method]);
  const mint = async () => {
    if (!server) return;
    const started = revision.current;
    setMinting(true);
    try {
      const result = await generate.mutateAsync({ kmipServerId: server.id });
      if (revision.current === started) setEnrollment(result);
    } catch (error) {
      failed("Failed to generate deploy command", error);
    } finally {
      setMinting(false);
    }
  };
  return { enrollment, minting, mint, clear };
};

const KmipServerDetailsByIDPageContent = () => {
  const { kmipServerId } = useParams({
    from: "/v4/organizations/$orgId/projects/kms/kmip-servers/$kmipServerId"
  });
  const orgId = useOrgId();
  const go = useGo();
  const { permission, isPending: permissionPending } = useOrgPermission();
  const { data: server, isPending, error } = useV4Adapter("kmip").useServer(kmipServerId);
  const { enrollment, minting, mint, clear } = useEnrollment(server);
  const [dialog, setDialog] = useState<"auth" | "cert" | "revoke" | "delete">();
  const can = (action: OrgKmipServerPermissionActions) =>
    permission.can(action, OrgPermissionSubjects.KmipServer);
  const back = () => go(kmipLinks.servers(orgId));

  if (permissionPending || (isPending && !error))
    return <Loader size="page" label="正在加载 KMIP 服务器" />;
  if (!can(OrgKmipServerPermissionActions.ListKmipServers))
    return (
      <AccessRestricted
        missing={[
          orgPermission(
            OrgKmipServerPermissionActions.ListKmipServers,
            OrgPermissionSubjects.KmipServer
          )
        ]}
      />
    );
  if (!server) {
    const missing = !error || [400, 404].includes(errorStatus(error) ?? 0);
    return (
      <EmptyState
        icon={missing ? "machine" : "alert-c"}
        title={missing ? "未找到 KMIP 服务器" : "无法加载 KMIP 服务器"}
        description={
          missing
            ? "它可能已被删除。请返回列表选择其他 KMIP 服务器。"
            : (error as Error | undefined)?.message
        }
        actions={
          <Button variant="outline" onClick={back}>
            返回 KMIP 服务器
          </Button>
        }
      />
    );
  }

  const canEdit = can(OrgKmipServerPermissionActions.EditKmipServers);
  const canRevoke = can(OrgKmipServerPermissionActions.RevokeKmipServerAccess);
  const canDelete = can(OrgKmipServerPermissionActions.DeleteKmipServers);
  const { authMethod } = server;
  const isIdentity = authMethod.method === "identity";

  const authItems: [string, ReactNode][] = [];
  if (!isIdentity)
    authItems.push([
      "Method",
      <ProviderLabel
        key="method"
        provider={{
          name: methodLabel[authMethod.method],
          image:
            authMethod.method === "aws"
              ? providerOf("identity-auth", IdentityAuthMethod.AWS_AUTH)?.image
              : undefined
        }}
      />
    ]);
  if (authMethod.method === "aws")
    authItems.push(
      ["Allowed principal ARNs", authMethod.config.allowedPrincipalArns || <Dash key="arns" />],
      ["Allowed account IDs", authMethod.config.allowedAccountIds || <Dash key="accounts" />]
    );
  if (authMethod.method === "identity" && authMethod.config.identityName)
    authItems.push(["Machine identity", authMethod.config.identityName]);

  return (
    <TooltipProvider>
      <div className={css.detailPage}>
        <Stack gap={24}>
          <PageHeader
            breadcrumb={[{ label: "KMIP 服务器", link: go.link(kmipLinks.servers(orgId)) }]}
            title={server.name}
            badges={<DocumentationLink href={KMIP_SERVER_DOCS} subject="KMIP servers" />}
            actions={
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" iconRight="more">
                    选项
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    onSelect={async () => {
                      if (await copyText(server.id))
                        toast({ tone: "neutral", title: "KMIP 服务器 ID 已复制到剪贴板" });
                    }}
                  >
                    <Icon name="copy" />
                    复制 KMIP 服务器 ID
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  {server.canRevoke && (
                    <DropdownMenuItem
                      variant="destructive"
                      disabledReason={canRevoke ? undefined : RESTRICTED}
                      onSelect={() => setDialog("revoke")}
                    >
                      <Icon name="lock" />
                      撤销访问
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem
                    variant="destructive"
                    disabledReason={canDelete ? undefined : RESTRICTED}
                    onSelect={() => setDialog("delete")}
                  >
                    <Icon name="trash" />
                    删除 KMIP 服务器
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            }
          />
          <DetailLayout
            asideLabel="Details"
            aside={
              <Card variant="framed" title="详情">
                <DataList
                  variant="props"
                  density="compact"
                  items={[
                    ["Name", server.name],
                    [
                      "ID",
                      <TruncatedValue
                        key="id"
                        value={server.id}
                        copyLabel="Copy KMIP server ID to clipboard"
                      />
                    ],
                    ["Created", formatDateTime(server.createdAt)]
                  ]}
                />
              </Card>
            }
            secondary={
              <>
                {!isIdentity && (
                  <Card
                    variant="framed"
                    title="证书配置"
                    action={
                      <EditDetailsButton
                        label="编辑证书配置"
                        allowed={canEdit}
                        onClick={() => setDialog("cert")}
                      />
                    }
                  >
                    <DataList
                      variant="props"
                      density="compact"
                      items={[
                        ["Hostnames or IPs", server.hostnamesOrIps || <Dash key="hosts" />],
                        ["Certificate TTL", server.ttl || "1y"],
                        ["Key algorithm", keyAlgorithmName(server.keyAlgorithm)]
                      ]}
                    />
                  </Card>
                )}
                <Card
                  variant="framed"
                  title="认证"
                  action={
                    isIdentity ? undefined : (
                      <EditDetailsButton
                        label="编辑身份验证方式"
                        allowed={canEdit}
                        onClick={() => setDialog("auth")}
                      />
                    )
                  }
                >
                  <Stack gap={12}>
                    {isIdentity && (
                      <Alert
                        tone="warn"
                        title="已通过机器身份进行身份验证（旧版）"
                        actions={
                          <Button variant="link" onClick={back}>
                            创建新的 KMIP 服务器
                          </Button>
                        }
                      >
                        此服务器仍在使用机器身份。请创建一个新的 KMIP 服务器以替换它。
                      </Alert>
                    )}
                    {authItems.length > 0 && (
                      <DataList variant="props" density="compact" items={authItems} />
                    )}
                  </Stack>
                </Card>
              </>
            }
          >
            <div className={css.column}>
              <DeployCard
                server={server}
                canEdit={canEdit}
                enrollment={enrollment}
                minting={minting}
                onGenerate={mint}
              />
              <ConnectClientsCard />
            </div>
          </DetailLayout>
        </Stack>
      </div>
      {dialog === "auth" && (
        <AuthMethodDialog server={server} onClose={() => setDialog(undefined)} onChanged={clear} />
      )}
      {dialog === "cert" && (
        <CertConfigDialog server={server} onClose={() => setDialog(undefined)} />
      )}
      {dialog === "revoke" && (
        <RevokeKmipServerDialog
          server={server}
          onClose={() => setDialog(undefined)}
          onRevoked={clear}
        />
      )}
      {dialog === "delete" && (
        <DeleteKmipServerDialog
          server={server}
          detail
          onClose={() => setDialog(undefined)}
          onDeleted={back}
        />
      )}
    </TooltipProvider>
  );
};

export const KmipServerDetailsByIDPage = () => (
  <>
    <PageTitle title="KMIP 服务器" />
    <KmipServerDetailsByIDPageContent />
  </>
);
