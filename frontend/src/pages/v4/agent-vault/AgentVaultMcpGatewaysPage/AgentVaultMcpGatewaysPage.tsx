import { useRef, useState } from "react";
import { useDiscardChangesGuard } from "@infisical/cipher/hooks/use-discard-changes-guard";
import { Alert } from "@infisical/cipher/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  DiscardChangesAlertDialog
} from "@infisical/cipher/ui/alert-dialog";
import { Button } from "@infisical/cipher/ui/button";
import { Code } from "@infisical/cipher/ui/code";
import { CodeBlock } from "@infisical/cipher/ui/code-block";
import {
  DataTable,
  type DataTableColumn,
  type DataTableRowActions
} from "@infisical/cipher/ui/data-table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import { DropdownMenuItem, DropdownMenuSeparator } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Field } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { MultiStep, type MultiStepResult } from "@infisical/cipher/ui/multi-step";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { Pagination } from "@infisical/cipher/ui/pagination";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@infisical/cipher/ui/tabs";
import { Meta, Text } from "@infisical/cipher/ui/text";
import { TooltipProvider } from "@infisical/cipher/ui/tooltip";
import { useParams } from "@tanstack/react-router";
import { isAxiosError } from "axios";
import { BanIcon, RefreshCwIcon, UnplugIcon } from "lucide-react";
import { z } from "zod";

import { PageTitle } from "@app/components/PageTitle";
import {
  ProjectPermissionAgentVaultProxyActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import { agentVaultDescriptionSchema } from "@app/helpers/agentVaultDescription";
import {
  MCP_PUBLIC_URL_MAX_LENGTH,
  parseMcpPublicUrl,
  toMcpOrigin
} from "@app/helpers/agentVaultMcpUrl";
import type {
  TAgentVaultMcpGateway,
  TAgentVaultMcpGatewayWithToken
} from "@app/hooks/api/agentVault/types";
import { useAgentVaultCreateIntent } from "@app/hooks/useAgentVaultCreateIntent";
import { useResetPageHelper } from "@app/hooks/useResetPageHelper";
import { slugSchema } from "@app/lib/schemas";

import { CopyButton } from "../../access/org/detail-parts";
import { useProjectPermission } from "../../access/permissions";
import { failed, readableFailure, saved } from "../../access/toast";
import { usePageSize } from "../../components/use-page-size";
import { useV4Adapter } from "../../data/adapters";
import { v4Path } from "../../links";
import { AgentVaultDocs } from "../resources/agent-vault-utils";
import { ProxyStatus } from "../resources/proxy-status";
import { DateCell, descriptionLine } from "../resources/shared";

import css from "../resources/resources.module.css";

const route = v4Path("/organizations/$orgId/projects/agent-vault/$projectId/mcp-gateways");
const TABLE = "agentVaultMcpGatewaysTable";

const cliCommand = (token: string, siteUrl: string) =>
  `INFISICAL_AGENT_VAULT_MCP_GATEWAY_TOKEN=${token} \\
infisical agent-vault mcp-gateway \\
  --domain ${siteUrl} \\
  --tls-enabled=false`;

const systemdEnvFile = (token: string) => `INFISICAL_AGENT_VAULT_MCP_GATEWAY_TOKEN=${token}`;

const systemdUnit = (siteUrl: string) =>
  `[Unit]
Description=Infisical Agent Vault MCP gateway
After=network-online.target
Wants=network-online.target

[Service]
EnvironmentFile=/etc/infisical/agent-vault-mcp-gateway.env
ExecStart=/usr/local/bin/infisical agent-vault mcp-gateway --domain ${siteUrl} --tls-enabled=false
Restart=always

[Install]
WantedBy=multi-user.target`;

const dockerCommand = (token: string, siteUrl: string) =>
  `docker run -d --name agent-vault-mcp-gateway \\
  -p 17324:17324 \\
  -e INFISICAL_AGENT_VAULT_MCP_GATEWAY_TOKEN=${token} \\
  infisical/cli agent-vault mcp-gateway \\
  --domain ${siteUrl} \\
  --tls-enabled=false`;

const kubernetesManifest = (token: string, siteUrl: string) =>
  `apiVersion: v1
kind: Secret
metadata:
  name: agent-vault-mcp-gateway
type: Opaque
stringData:
  INFISICAL_AGENT_VAULT_MCP_GATEWAY_TOKEN: ${token}
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: agent-vault-mcp-gateway
spec:
  replicas: 2
  selector:
    matchLabels:
      app: agent-vault-mcp-gateway
  template:
    metadata:
      labels:
        app: agent-vault-mcp-gateway
    spec:
      containers:
        - name: agent-vault-mcp-gateway
          image: infisical/cli
          args: ["agent-vault", "mcp-gateway", "--domain", "${siteUrl}", "--tls-enabled=false"]
          envFrom:
            - secretRef:
                name: agent-vault-mcp-gateway
          ports:
            - containerPort: 17324`;

const settingsSchema = z
  .object({
    name: slugSchema({ max: 64, field: "Name" }),
    description: agentVaultDescriptionSchema.optional(),
    publicUrl: z.string().trim().max(MCP_PUBLIC_URL_MAX_LENGTH),
    pollInterval: z
      .string()
      .refine((value) => value.trim() !== "", "必须填写轮询间隔")
      .pipe(
        z.coerce
          .number({ invalid_type_error: "必须填写轮询间隔" })
          .int("轮询间隔必须为整数秒")
          .min(10, "轮询间隔不能少于 10 秒")
          .max(300, "轮询间隔不能超过 300 秒")
      )
  })
  .superRefine((data, ctx) => {
    if (!data.publicUrl) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["publicUrl"],
        message: "Enter the address apps reach this MCP gateway at."
      });
      return;
    }
    const urlError = parseMcpPublicUrl(data.publicUrl).error;
    if (urlError)
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["publicUrl"], message: urlError });
  });

type TSettingsDraft = {
  name: string;
  description: string;
  publicUrl: string;
  pollInterval: string;
};

const McpGatewaySettingsDialog = ({
  projectId,
  mcpGateway,
  onCreated,
  onClose
}: {
  projectId: string;
  mcpGateway?: TAgentVaultMcpGateway;
  onCreated: (token: TAgentVaultMcpGatewayWithToken) => void;
  onClose: () => void;
}) => {
  const resources = useV4Adapter("agentVaultResources");
  const create = resources.useCreateMcpGateway(projectId);
  const update = resources.useUpdateMcpGateway(projectId);
  const [initialDraft] = useState<TSettingsDraft>(() => ({
    name: mcpGateway?.name ?? "",
    description: mcpGateway?.description ?? "",
    publicUrl: mcpGateway?.publicUrl ?? "",
    pollInterval: String(mcpGateway?.pollInterval ?? 60)
  }));
  const [draft, setDraft] = useState(initialDraft);
  const completed = useRef(false);
  const isDirty = (Object.keys(draft) as (keyof TSettingsDraft)[]).some(
    (key) => draft[key] !== initialDraft[key]
  );
  const { requestDiscard, discardDialogProps } = useDiscardChangesGuard({
    isDirty,
    onDiscard: onClose
  });
  // Settled by the "Change public URL?" dialog, which the save waits on.
  const [confirmUrlChange, setConfirmUrlChange] = useState<(isConfirmed: boolean) => void>();
  const set = (key: keyof TSettingsDraft) => (value: string) =>
    setDraft((current) => ({ ...current, [key]: value }));

  let saveDelayNote: string | undefined;
  if (mcpGateway?.heartbeat)
    saveDelayNote = mcpGateway.isHealthy
      ? "This MCP gateway picks up the change on its next poll."
      : "This MCP gateway is not connected right now. It picks up the change when it reconnects.";

  const validate = (): MultiStepResult => {
    const result = settingsSchema.safeParse(draft);
    if (result.success) return true;
    const fields: Record<string, string> = {};
    result.error.issues.forEach((issue) => {
      const key = String(issue.path[0]);
      fields[key] = fields[key] ?? issue.message;
    });
    return { fields };
  };

  const save = async (): Promise<MultiStepResult> => {
    const result = settingsSchema.safeParse(draft);
    if (!result.success) return validate();
    const { data } = result;
    const publicUrl = toMcpOrigin(data.publicUrl) ?? data.publicUrl;
    const isUrlChanged = Boolean(mcpGateway) && publicUrl !== mcpGateway?.publicUrl;
    // Apps signed in through the saved URL are disconnected once it changes.
    if (isUrlChanged) {
      const isConfirmed = await new Promise<boolean>((resolve) => {
        setConfirmUrlChange(() => resolve);
      });
      setConfirmUrlChange(undefined);
      if (!isConfirmed) return false;
    }
    try {
      if (mcpGateway) {
        await update.mutateAsync({
          mcpGatewayId: mcpGateway.id,
          name: data.name,
          description: data.description || null,
          pollInterval: data.pollInterval,
          ...(isUrlChanged && { publicUrl })
        });
        completed.current = true;
        saved(`MCP gateway ${data.name} updated`);
      } else {
        const created = await create.mutateAsync({
          name: data.name,
          description: data.description || undefined,
          publicUrl,
          pollInterval: data.pollInterval
        });
        completed.current = true;
        saved(`MCP gateway ${data.name} created`);
        onCreated(created);
      }
    } catch (error) {
      // A 400 or 409 is about this form, such as a public URL another MCP gateway uses, so it stays beside the fields.
      const message: unknown = isAxiosError(error) ? error.response?.data?.message : undefined;
      const status = isAxiosError(error) ? error.response?.status : undefined;
      if ((status === 400 || status === 409) && typeof message === "string") {
        if (/public URL/i.test(message)) return { fields: { publicUrl: message } };
        if (/name/i.test(message)) return { fields: { name: message } };
        return { message };
      }
      return readableFailure(`Couldn't ${mcpGateway ? "update" : "create"} the MCP gateway`)(error);
    }
    return true;
  };

  return (
    <>
      <MultiStep
        variant="dialog"
        completeVariant="accent"
        open
        onOpenChange={(open) => {
          if (open) return;
          if (completed.current) onClose();
          else requestDiscard();
        }}
        title={mcpGateway ? "编辑设置" : "创建 MCP 网关"}
        description="允许 Claude 和 ChatGPT 等应用使用您的 MCP 服务。"
        completeLabel={mcpGateway ? "Save" : "Create"}
        onComplete={save}
        steps={[
          {
            title: "设置",
            validate,
            content: (
              <Stack gap={16}>
                <Field label="名称" name="name">
                  <Input
                    value={draft.name}
                    maxLength={64}
                    placeholder="mcp-gateway-1"
                    onChange={(event) => set("name")(event.target.value)}
                  />
                </Field>
                <Field label="描述" name="description" optional>
                  <Input
                    value={draft.description}
                    maxLength={256}
                    placeholder="支持团队的 MCP 访问权限"
                    onChange={(event) => set("description")(event.target.value)}
                  />
                </Field>
                <Field
                  label="公开 URL"
                  name="publicUrl"
                  description="仅填写地址，不含路径。应用将通过此地址加上 /mcp 进行连接。"
                >
                  <Input
                    mono
                    value={draft.publicUrl}
                    maxLength={MCP_PUBLIC_URL_MAX_LENGTH}
                    placeholder="https://mcp.acme.com"
                    spellCheck={false}
                    onChange={(event) => set("publicUrl")(event.target.value)}
                  />
                </Field>
                <Field
                  label="轮询间隔"
                  name="pollInterval"
                  description="MCP 网关刷新配置的频率（单位：秒）。"
                >
                  <Input
                    inputMode="numeric"
                    value={draft.pollInterval}
                    onChange={(event) => set("pollInterval")(event.target.value)}
                  />
                </Field>
                {saveDelayNote && <Alert tone="info">{saveDelayNote}</Alert>}
              </Stack>
            )
          }
        ]}
      />
      <AlertDialog
        open={Boolean(confirmUrlChange)}
        onOpenChange={(open) => !open && confirmUrlChange?.(false)}
      >
        <AlertDialogContent tone="danger" icon={UnplugIcon}>
          <AlertDialogHeader>
            <AlertDialogTitle>更改公共 URL？</AlertDialogTitle>
            <AlertDialogDescription>
              这将断开通过旧 URL 连接的应用。正在运行的 MCP 网关将在下次轮询时停止为其提供服务。请将新地址指向 MCP 网关，随后成员需使用新的 MCP URL 重新连接其应用。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => confirmUrlChange?.(true)}>
              更改 URL
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <DiscardChangesAlertDialog {...discardDialogProps} />
    </>
  );
};

const McpGatewayTokenDialog = ({
  mcpGatewayToken,
  onOpenChange
}: {
  mcpGatewayToken?: TAgentVaultMcpGatewayWithToken;
  onOpenChange: (open: boolean) => void;
}) => {
  const token = mcpGatewayToken?.mcpGatewayToken ?? "";
  const { protocol, hostname, port } = window.location;
  const siteUrl = `${protocol}//${hostname}${port && port !== "80" ? `:${port}` : ""}`;
  return (
    <Dialog open={Boolean(mcpGatewayToken)} onOpenChange={onOpenChange}>
      <DialogContent onInteractOutside={(event) => event.preventDefault()}>
        <DialogHeader>
          <DialogTitle>MCP 网关令牌</DialogTitle>
          <DialogDescription>
            使用此令牌启动 MCP 网关。您可以根据需要在任意多台机器上运行。
          </DialogDescription>
        </DialogHeader>
        <Stack gap={16}>
          <Alert tone="warn">
            此令牌仅显示一次。在您轮换令牌或撤销 MCP 网关的访问权限之前，它一直有效。
          </Alert>
          <CodeBlock code={token} label="MCP 网关令牌" />
          <Tabs defaultValue="cli">
            <TabsList aria-label="部署目标">
              <TabsTrigger value="cli">CLI</TabsTrigger>
              <TabsTrigger value="systemd">systemd</TabsTrigger>
              <TabsTrigger value="docker">Docker</TabsTrigger>
              <TabsTrigger value="kubernetes">Kubernetes</TabsTrigger>
            </TabsList>
            <TabsContent value="cli">
              <CodeBlock code={cliCommand(token, siteUrl)} label="命令" />
            </TabsContent>
            <TabsContent value="systemd">
              <Stack gap={8}>
                <CodeBlock
                  code={systemdEnvFile(token)}
                  label="/etc/infisical/agent-vault-mcp-gateway.env (chmod 600)"
                />
                <CodeBlock
                  code={systemdUnit(siteUrl)}
                  label="/etc/systemd/system/agent-vault-mcp-gateway.service"
                />
              </Stack>
            </TabsContent>
            <TabsContent value="docker">
              <CodeBlock code={dockerCommand(token, siteUrl)} label="命令" />
            </TabsContent>
            <TabsContent value="kubernetes">
              <CodeBlock code={kubernetesManifest(token, siteUrl)} label="清单" />
            </TabsContent>
          </Tabs>
          <Text>
            点 <Code>{mcpGatewayToken?.mcpGateway.publicUrl}</Code> 位于本机的 17324 端口。连接成功后将显示为“健康”。
          </Text>
          <Meta mono={false}>
            使用以下方式提供 TLS <Code>--tls-cert</Code> 和 <Code>--tls-key</Code>，或者在前端部署 TLS 终结器并传递 <Code>--tls-enabled=false</Code>.
          </Meta>
        </Stack>
        <DialogFooter>
          <Button variant="primary" onClick={() => onOpenChange(false)}>
            完成
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

type TConfirm = {
  kind: "rotate" | "revoke" | "delete";
  mcpGateway: TAgentVaultMcpGateway;
};

const CONFIRM_COPY = {
  rotate: {
    title: (name: string) => `Rotate the token for ${name}?`,
    description: "当前令牌将停止工作。请使用新令牌重启 MCP 网关。",
    action: "Rotate"
  },
  revoke: {
    title: (name: string) => `Revoke ${name}?`,
    description:
      "通过此 MCP 网关连接的应用将停止工作。如需恢复，请轮换其令牌。",
    action: "Revoke access"
  },
  delete: {
    title: (name: string) => `Delete ${name}?`,
    description:
      "这将断开通过此 MCP 网关连接的应用，成员需通过其他 MCP 网关重新连接。正在运行的 MCP 网关将在下次轮询时停止为其提供服务。此操作无法撤销。",
    action: "Delete"
  }
};

const McpGatewayMenu = ({
  canIssueTokens,
  canRevoke,
  canDelete,
  onConfirm
}: {
  canIssueTokens: boolean;
  canRevoke: boolean;
  canDelete: boolean;
  onConfirm: (kind: TConfirm["kind"]) => void;
}) => (
  <>
    {canIssueTokens && (
      <DropdownMenuItem onSelect={() => onConfirm("rotate")}>
        <Icon icon={RefreshCwIcon} />
        轮换 MCP 网关令牌
      </DropdownMenuItem>
    )}
    {canIssueTokens && (canRevoke || canDelete) && <DropdownMenuSeparator />}
    {canRevoke && (
      <DropdownMenuItem variant="destructive" onSelect={() => onConfirm("revoke")}>
        <Icon icon={BanIcon} />
        撤销访问
      </DropdownMenuItem>
    )}
    {canDelete && (
      <DropdownMenuItem variant="destructive" onSelect={() => onConfirm("delete")}>
        <Icon name="trash" />
        删除 MCP 网关
      </DropdownMenuItem>
    )}
  </>
);

const McpGateways = ({ projectId }: { projectId: string }) => {
  const resources = useV4Adapter("agentVaultResources");
  const { permission, isPending: isPermissionPending } = useProjectPermission(projectId);
  const canProxy = (action: ProjectPermissionAgentVaultProxyActions) =>
    permission.can(action, ProjectPermissionSub.AgentVaultProxies);
  const canCreate = canProxy(ProjectPermissionAgentVaultProxyActions.Create);
  // The list carries each MCP gateway's settings only for those who can change them, as the server decides.
  const showsSettings = canProxy(ProjectPermissionAgentVaultProxyActions.Edit);
  const canIssueTokens = canProxy(ProjectPermissionAgentVaultProxyActions.IssueToken);
  const canRevoke = canProxy(ProjectPermissionAgentVaultProxyActions.Revoke);
  const canDelete = canProxy(ProjectPermissionAgentVaultProxyActions.Delete);
  const hasMenu = canIssueTokens || canRevoke || canDelete;
  const [sort, setSort] = useState<{ columnId: string; direction: "asc" | "desc" }>({
    columnId: "createdAt",
    direction: "desc"
  });
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = usePageSize(TABLE, 20);
  const [dialog, setDialog] = useState<{ mcpGateway?: TAgentVaultMcpGateway }>();
  const [confirm, setConfirm] = useState<TConfirm>();
  const [mcpGatewayToken, setMcpGatewayToken] = useState<TAgentVaultMcpGatewayWithToken>();
  useAgentVaultCreateIntent(() => setDialog({}), canCreate);

  const { data, isPending } = resources.useMcpGateways(projectId, {
    orderBy: sort.columnId === "name" ? "name" : "createdAt",
    orderDirection: sort.direction,
    limit: perPage,
    offset: (page - 1) * perPage
  });
  const mcpGateways = data?.mcpGateways ?? [];
  const totalCount = data?.totalCount ?? 0;
  useResetPageHelper({ totalCount, offset: (page - 1) * perPage, setPage });
  const remove = resources.useDeleteMcpGateway(projectId);
  const revoke = resources.useRevokeMcpGatewayAccess(projectId);
  const rotate = resources.useRotateMcpGatewayToken(projectId);
  const isConfirmPending = rotate.isPending || revoke.isPending || remove.isPending;

  const columns: DataTableColumn<TAgentVaultMcpGateway>[] = [
    {
      id: "name",
      header: "名称",
      primary: true,
      sortable: true,
      grow: true,
      minWidth: 200,
      text: (mcpGateway) => mcpGateway.name,
      render: (mcpGateway) => (
        <span title={mcpGateway.name} className={css.name}>
          {mcpGateway.name}
        </span>
      ),
      secondary: (mcpGateway) => descriptionLine(mcpGateway.description)
    },
    {
      id: "status",
      header: "状态",
      width: 136,
      render: (mcpGateway) => <ProxyStatus proxy={mcpGateway} />
    },
    {
      id: "mcpUrl",
      header: "MCP URL",
      width: 320,
      text: (mcpGateway) => mcpGateway.mcpUrl,
      render: (mcpGateway) => (
        <Inline gap={4} align="center" wrap={false}>
          <Meta mono title={mcpGateway.mcpUrl} className={css.name}>
            {mcpGateway.mcpUrl}
          </Meta>
          <CopyButton
            value={mcpGateway.mcpUrl}
            label="复制 MCP URL"
            failure="Couldn't copy the MCP URL"
          />
        </Inline>
      )
    },
    ...(showsSettings
      ? [
          {
            id: "createdAt",
            header: "已创建",
            sortable: true,
            width: 128,
            render: (mcpGateway: TAgentVaultMcpGateway) =>
              mcpGateway.createdAt ? <DateCell value={mcpGateway.createdAt} /> : null
          } satisfies DataTableColumn<TAgentVaultMcpGateway>
        ]
      : [])
  ];

  const rowActions: DataTableRowActions<TAgentVaultMcpGateway> | undefined =
    showsSettings || hasMenu
      ? {
          menuLabel: "MCP gateway options",
          inline: showsSettings
            ? [
                {
                  label: "编辑设置",
                  icon: "pencil",
                  onSelect: (mcpGateway) => setDialog({ mcpGateway })
                }
              ]
            : undefined,
          renderMenu: hasMenu
            ? (mcpGateway) => (
                <McpGatewayMenu
                  canIssueTokens={canIssueTokens}
                  canRevoke={canRevoke}
                  canDelete={canDelete}
                  onConfirm={(kind) => setConfirm({ kind, mcpGateway })}
                />
              )
            : undefined
        }
      : undefined;

  const runConfirm = async ({ kind, mcpGateway }: TConfirm) => {
    try {
      if (kind === "rotate") {
        const result = await rotate.mutateAsync(mcpGateway.id);
        setMcpGatewayToken(result);
      } else if (kind === "revoke") {
        await revoke.mutateAsync(mcpGateway.id);
        saved(`MCP gateway ${mcpGateway.name} revoked`);
      } else {
        await remove.mutateAsync(mcpGateway.id);
        saved(`MCP gateway ${mcpGateway.name} deleted`);
      }
    } catch (error) {
      failed(
        `Failed to ${kind === "rotate" ? "rotate the MCP gateway token" : `${kind} MCP gateway`}`,
        error
      );
    }
    setConfirm(undefined);
  };

  return (
    <>
      <Stack gap={24}>
        <PageHeader
          title="MCP 网关"
          description="管理让 Agent 通过单个 URL 访问您的 MCP 服务的 MCP 网关。"
          badges={<DocumentationLink href={AgentVaultDocs.mcpGateways} subject="MCP gateways" />}
          actions={
            canCreate ? (
              <Button variant="accent" icon="plus" onClick={() => setDialog({})}>
                创建 MCP 网关
              </Button>
            ) : undefined
          }
        />
        <DataTable
          label="MCP 网关"
          rows={mcpGateways}
          columns={columns}
          loading={isPending || isPermissionPending}
          getRowId={(mcpGateway) => mcpGateway.id}
          rowLabel={(mcpGateway) => mcpGateway.name}
          rowActions={rowActions}
          sort={sort}
          onSortChange={(next) => {
            setSort(next);
            setPage(1);
          }}
          empty={
            <EmptyState
              size="sm"
              media="bare"
              icon="globe"
              title="暂无 MCP 网关"
              description={
                canCreate
                  ? "创建 MCP 网关并在应用可访问的位置启动它。"
                  : "请联系管理员进行设置。"
              }
              actions={
                canCreate ? (
                  <Button variant="outline" icon="plus" onClick={() => setDialog({})}>
                    创建 MCP 网关
                  </Button>
                ) : undefined
              }
            />
          }
          pagination={
            totalCount > 0 ? (
              <Pagination
                label="MCP 网关页面"
                variant="compact"
                page={page}
                onPageChange={setPage}
                total={totalCount}
                pageSize={perPage}
                pageSizeOptions={[10, 20, 50, 100]}
                onPageSizeChange={(next) => {
                  setPerPage(next);
                  setPage(1);
                }}
              />
            ) : undefined
          }
        />
      </Stack>
      {dialog && (
        <McpGatewaySettingsDialog
          key={dialog.mcpGateway?.id ?? "new"}
          projectId={projectId}
          mcpGateway={dialog.mcpGateway}
          onCreated={setMcpGatewayToken}
          onClose={() => setDialog(undefined)}
        />
      )}
      <McpGatewayTokenDialog
        mcpGatewayToken={mcpGatewayToken}
        onOpenChange={(open) => !open && setMcpGatewayToken(undefined)}
      />
      <AlertDialog
        open={Boolean(confirm)}
        onOpenChange={(open) => !open && !isConfirmPending && setConfirm(undefined)}
      >
        <AlertDialogContent
          // A new key per confirm, so text typed to confirm one action never carries over to the next.
          key={confirm ? `${confirm.kind}-${confirm.mcpGateway.id}` : undefined}
          tone={confirm?.kind === "rotate" ? "neutral" : "danger"}
          pending={isConfirmPending}
          confirmText={confirm && confirm.kind !== "rotate" ? confirm.kind : undefined}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm ? CONFIRM_COPY[confirm.kind].title(confirm.mcpGateway.name) : ""}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm ? CONFIRM_COPY[confirm.kind].description : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              loading={isConfirmPending}
              onClick={(event) => {
                event.preventDefault();
                if (confirm) runConfirm(confirm);
              }}
            >
              {confirm ? CONFIRM_COPY[confirm.kind].action : ""}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export const AgentVaultMcpGatewaysPage = () => {
  const { projectId } = useParams({ from: route });
  return (
    <TooltipProvider>
      <PageTitle title="MCP 网关" />
      <McpGateways key={projectId} projectId={projectId} />
    </TooltipProvider>
  );
};
