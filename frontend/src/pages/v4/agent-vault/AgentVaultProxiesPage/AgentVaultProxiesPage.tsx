import { useState } from "react";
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
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { Pagination } from "@infisical/cipher/ui/pagination";
import { RadioGroup, RadioGroupItem } from "@infisical/cipher/ui/radio-group";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@infisical/cipher/ui/tabs";
import { Meta } from "@infisical/cipher/ui/text";
import { Tooltip, TooltipProvider } from "@infisical/cipher/ui/tooltip";
import { useParams } from "@tanstack/react-router";
import { isAxiosError } from "axios";
import { BanIcon, RefreshCwIcon } from "lucide-react";
import { z } from "zod";

import { PageTitle } from "@app/components/PageTitle";
import {
  ProjectPermissionAgentVaultProxyActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import { agentVaultDescriptionSchema } from "@app/helpers/agentVaultDescription";
import { addHostListIssues } from "@app/helpers/agentVaultHostPattern";
import { downloadTxtFile } from "@app/helpers/download";
import { AgentVaultTrafficPolicy, isServiceHostsPolicy } from "@app/hooks/api/agentVault/enums";
import type { TAgentVaultProxy, TAgentVaultProxyToken } from "@app/hooks/api/agentVault/types";
import { useAgentVaultCreateIntent } from "@app/hooks/useAgentVaultCreateIntent";
import { useResetPageHelper } from "@app/hooks/useResetPageHelper";
import { slugSchema } from "@app/lib/schemas";

import { CopyButton } from "../../access/org/detail-parts";
import { useProjectPermission } from "../../access/permissions";
import { failed, saved } from "../../access/toast";
import { usePageSize } from "../../components/use-page-size";
import { useV4Adapter } from "../../data/adapters";
import { v4Path } from "../../links";
import { AgentVaultDocs } from "../resources/agent-vault-utils";
import { ProxyStatus } from "../resources/proxy-status";
import { DateCell, descriptionLine } from "../resources/shared";

import css from "../resources/resources.module.css";

const route = v4Path("/organizations/$orgId/projects/agent-vault/$projectId/proxies");
const TABLE = "agentVaultProxiesTable";

const cliCommand = (token: string, siteUrl: string) =>
  `INFISICAL_AGENT_VAULT_PROXY_TOKEN=${token} \\
infisical agent-vault proxy \\
  --domain ${siteUrl}`;

const systemdEnvFile = (token: string) => `INFISICAL_AGENT_VAULT_PROXY_TOKEN=${token}`;

const systemdUnit = (siteUrl: string) =>
  `[Unit]
Description=Infisical Agent Vault proxy
After=network-online.target
Wants=network-online.target

[Service]
EnvironmentFile=/etc/infisical/agent-vault-proxy.env
ExecStart=/usr/local/bin/infisical agent-vault proxy --domain ${siteUrl}
Restart=always

[Install]
WantedBy=multi-user.target`;

const dockerCommand = (token: string, siteUrl: string) =>
  `docker run -d --name agent-vault-proxy \\
  -p 17323:17323 \\
  -v agent-vault-proxy:/etc/infisical/agent-vault \\
  -e INFISICAL_AGENT_VAULT_PROXY_TOKEN=${token} \\
  infisical/cli agent-vault proxy \\
  --domain ${siteUrl}`;

const kubernetesManifest = (token: string, siteUrl: string) =>
  `apiVersion: v1
kind: Secret
metadata:
  name: agent-vault-proxy
type: Opaque
stringData:
  INFISICAL_AGENT_VAULT_PROXY_TOKEN: ${token}
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: agent-vault-proxy
spec:
  replicas: 2
  selector:
    matchLabels:
      app: agent-vault-proxy
  template:
    metadata:
      labels:
        app: agent-vault-proxy
    spec:
      containers:
        - name: agent-vault-proxy
          image: infisical/cli
          args: ["agent-vault", "proxy", "--domain", "${siteUrl}"]
          envFrom:
            - secretRef:
                name: agent-vault-proxy
          ports:
            - containerPort: 17323`;

const settingsSchema = z
  .object({
    name: slugSchema({ max: 64, field: "Name" }),
    description: agentVaultDescriptionSchema,
    trafficPolicy: z.nativeEnum(AgentVaultTrafficPolicy),
    allowedHosts: z.string().trim().max(1024),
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
    if (data.trafficPolicy !== AgentVaultTrafficPolicy.ServiceHosts) return;
    addHostListIssues(data.allowedHosts, ctx, ["allowedHosts"]);
  });

const TRAFFIC_CHOICES = [
  {
    value: AgentVaultTrafficPolicy.AnyHost,
    title: "任意主机",
    description: "允许请求访问任意主机。"
  },
  {
    value: AgentVaultTrafficPolicy.ServiceHosts,
    title: "仅限服务主机",
    description: "仅允许请求访问会话所涵盖服务对应的主机。"
  }
];

const allowedHostsOf = (proxy: TAgentVaultProxy) =>
  proxy.allowedHosts
    ? proxy.allowedHosts
        .split(",")
        .map((host) => host.trim())
        .filter(Boolean)
    : [];

const truncateFingerprint = (fingerprint: string) =>
  `${fingerprint.split(":").slice(0, 5).join(":")}...`;

const TrafficPolicy = ({ proxy }: { proxy: TAgentVaultProxy }) => {
  const isServiceHostsOnly = isServiceHostsPolicy(proxy.trafficPolicy);
  const allowedHosts = isServiceHostsOnly ? allowedHostsOf(proxy) : [];
  const label = `${isServiceHostsOnly ? "Service hosts only" : "Any host"}${
    allowedHosts.length
      ? `, ${allowedHosts.length} ${allowedHosts.length === 1 ? "exception" : "exceptions"}`
      : ""
  }`;
  if (!allowedHosts.length) return <span>{label}</span>;
  return (
    <Tooltip content={allowedHosts.join(", ")}>
      <Meta mono={false} tabIndex={0}>
        {label}
      </Meta>
    </Tooltip>
  );
};

type TSettingsDraft = {
  name: string;
  description: string;
  trafficPolicy: AgentVaultTrafficPolicy;
  allowedHosts: string;
  pollInterval: string;
};

type TSettings = z.infer<typeof settingsSchema>;

const ProxySettingsDialog = ({
  projectId,
  proxy,
  onCreated,
  onOpenChange
}: {
  projectId: string;
  proxy?: TAgentVaultProxy;
  onCreated: (token: TAgentVaultProxyToken) => void;
  onOpenChange: (open: boolean) => void;
}) => {
  const resources = useV4Adapter("agentVaultResources");
  const create = resources.useCreateProxy(projectId);
  const update = resources.useUpdateProxy(projectId);
  const [initialDraft] = useState<TSettingsDraft>(() => ({
    name: proxy?.name ?? "",
    description: proxy?.description ?? "",
    trafficPolicy:
      proxy && isServiceHostsPolicy(proxy.trafficPolicy)
        ? AgentVaultTrafficPolicy.ServiceHosts
        : AgentVaultTrafficPolicy.AnyHost,
    allowedHosts: proxy?.allowedHosts ?? "",
    pollInterval: String(proxy?.pollInterval ?? 60)
  }));
  const [draft, setDraft] = useState(initialDraft);
  const isDirty = (Object.keys(draft) as (keyof TSettingsDraft)[]).some(
    (key) => draft[key] !== initialDraft[key]
  );
  const { requestDiscard, discardDialogProps } = useDiscardChangesGuard({
    isDirty,
    onDiscard: () => onOpenChange(false)
  });
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [formError, setFormError] = useState<string>();
  const [pending, setPending] = useState(false);
  const set = (key: keyof TSettingsDraft) => (value: string) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };
  let saveDelayNote: string | undefined;
  if (proxy?.heartbeat)
    saveDelayNote = proxy.isHealthy
      ? "This proxy picks up the change on its next poll."
      : "This proxy is not connected right now. It picks up the change when it reconnects.";

  const save = async (data: TSettings) => {
    setFormError(undefined);
    const settings = {
      trafficPolicy: data.trafficPolicy,
      allowedHosts: data.allowedHosts ? data.allowedHosts : null,
      pollInterval: data.pollInterval
    };
    setPending(true);
    try {
      if (proxy) {
        await update.mutateAsync({
          proxyId: proxy.id,
          name: data.name,
          description: data.description || null,
          ...settings
        });
        saved(`Proxy ${data.name} updated`);
        onOpenChange(false);
      } else {
        const created = await create.mutateAsync({
          name: data.name,
          description: data.description || undefined,
          ...settings
        });
        saved(`Proxy ${data.name} created`);
        onOpenChange(false);
        onCreated(created);
      }
    } catch (error) {
      // A 400 or 409 is about this form, so it stays in the dialog: on the Name field when it is about
      // the name, such as a name another proxy uses.
      const message: unknown = isAxiosError(error) ? error.response?.data?.message : undefined;
      const status = isAxiosError(error) ? error.response?.status : undefined;
      if ((status === 400 || status === 409) && typeof message === "string") {
        if (/name/i.test(message)) setErrors((current) => ({ ...current, name: message }));
        else setFormError(message);
      } else {
        failed(`Failed to ${proxy ? "update" : "create"} proxy`, error);
      }
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !pending && requestDiscard()}>
      <DialogContent pending={pending}>
        <DialogHeader>
          <DialogTitle>{proxy ? "编辑设置" : "创建代理"}</DialogTitle>
        </DialogHeader>
        <form
          id="agent-vault-proxy"
          autoComplete="off"
          onSubmit={async (event) => {
            event.preventDefault();
            const result = settingsSchema.safeParse(draft);
            if (!result.success) {
              const next: Record<string, string> = {};
              result.error.issues.forEach((issue) => {
                const key = String(issue.path[0]);
                next[key] = next[key] ?? issue.message;
              });
              setErrors(next);
              return;
            }
            await save(result.data);
          }}
        >
          <Stack gap={16}>
            <Field label="名称" error={errors.name}>
              <Input
                value={draft.name}
                maxLength={64}
                placeholder="egress-1"
                invalid={Boolean(errors.name)}
                onChange={(event) => set("name")(event.target.value)}
              />
            </Field>
            <Field label="描述" optional error={errors.description}>
              <Input
                value={draft.description}
                maxLength={256}
                placeholder="Staging 集群的出站流量"
                invalid={Boolean(errors.description)}
                onChange={(event) => set("description")(event.target.value)}
              />
            </Field>
            <Field label="流量策略" group>
              <RadioGroup value={draft.trafficPolicy} onValueChange={set("trafficPolicy")}>
                {TRAFFIC_CHOICES.map((choice) => (
                  <RadioGroupItem
                    key={choice.value}
                    value={choice.value}
                    label={choice.title}
                    description={choice.description}
                  />
                ))}
              </RadioGroup>
            </Field>
            {draft.trafficPolicy === AgentVaultTrafficPolicy.ServiceHosts && (
              <Field
                label="例外情况"
                optional
                description="代理可访问的其他主机，以逗号分隔。"
                error={errors.allowedHosts}
              >
                <Input
                  mono
                  value={draft.allowedHosts}
                  placeholder="registry.npmjs.org, proxy.golang.org"
                  invalid={Boolean(errors.allowedHosts)}
                  onChange={(event) => set("allowedHosts")(event.target.value)}
                />
              </Field>
            )}
            <Field
              label="轮询间隔"
              description="代理刷新配置的频率（单位：秒）。"
              error={errors.pollInterval}
            >
              <Input
                inputMode="numeric"
                value={draft.pollInterval}
                invalid={Boolean(errors.pollInterval)}
                onChange={(event) => set("pollInterval")(event.target.value)}
              />
            </Field>
            {saveDelayNote && <Alert tone="info">{saveDelayNote}</Alert>}
            {formError && <Alert tone="bad">{formError}</Alert>}
          </Stack>
        </form>
        <DialogFooter>
          <Button
            variant="ghost"
            disabledReason={
              pending ? `Wait for the proxy to ${proxy ? "save" : "be created"}` : undefined
            }
            onClick={requestDiscard}
          >
            取消
          </Button>
          <Button variant="accent" type="submit" form="agent-vault-proxy" loading={pending}>
            {proxy ? "保存" : "创建代理"}
          </Button>
        </DialogFooter>
      </DialogContent>
      <DiscardChangesAlertDialog {...discardDialogProps} />
    </Dialog>
  );
};

const ProxyTokenDialog = ({
  proxyToken,
  onOpenChange
}: {
  proxyToken?: TAgentVaultProxyToken;
  onOpenChange: (open: boolean) => void;
}) => {
  const token = proxyToken?.proxyToken ?? "";
  const { protocol, hostname, port } = window.location;
  const siteUrl = `${protocol}//${hostname}${port && port !== "80" ? `:${port}` : ""}`;
  return (
    <Dialog open={Boolean(proxyToken)} onOpenChange={onOpenChange}>
      <DialogContent onInteractOutside={(event) => event.preventDefault()}>
        <DialogHeader>
          <DialogTitle>代理令牌</DialogTitle>
          <DialogDescription>
            使用此令牌启动代理。您可以根据需要在任意多台机器上运行。
          </DialogDescription>
        </DialogHeader>
        <Stack gap={16}>
          <Alert tone="warn">
            此令牌仅显示一次。在您轮换令牌或撤销代理的访问权限之前，它一直有效。
          </Alert>
          <CodeBlock code={token} label="代理令牌" />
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
                  label="/etc/infisical/agent-vault-proxy.env (chmod 600)"
                />
                <CodeBlock
                  code={systemdUnit(siteUrl)}
                  label="/etc/systemd/system/agent-vault-proxy.service"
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
  proxy: TAgentVaultProxy;
};

const CONFIRM_COPY = {
  rotate: {
    title: (name: string) => `Rotate the token for ${name}?`,
    description:
      "当前令牌将停止工作，且代理将获取新的证书颁发机构。请使用新令牌重启代理。固定了代理指纹的 Agent 需要更新为新指纹。",
    action: "Rotate"
  },
  revoke: {
    title: (name: string) => `Revoke ${name}?`,
    description:
      "代理将停止向请求添加凭据。如需恢复，请轮换其令牌。",
    action: "Revoke access"
  },
  delete: {
    title: (name: string) => `Delete ${name}?`,
    description: "代理将停止向请求添加凭据。此操作无法撤销。",
    action: "Delete"
  }
};

const ProxyMenu = ({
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
        轮换代理令牌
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
        删除代理
      </DropdownMenuItem>
    )}
  </>
);

const Proxies = ({ projectId }: { projectId: string }) => {
  const resources = useV4Adapter("agentVaultResources");
  const { permission, isPending: isPermissionPending } = useProjectPermission(projectId);
  const canProxy = (action: ProjectPermissionAgentVaultProxyActions) =>
    permission.can(action, ProjectPermissionSub.AgentVaultProxies);
  const canCreateProxies = canProxy(ProjectPermissionAgentVaultProxyActions.Create);
  // The list carries each proxy's settings only for those who can change them, as the server decides.
  const showsSettings = canProxy(ProjectPermissionAgentVaultProxyActions.Edit);
  const canIssueTokens = canProxy(ProjectPermissionAgentVaultProxyActions.IssueToken);
  const canRevokeProxies = canProxy(ProjectPermissionAgentVaultProxyActions.Revoke);
  const canDeleteProxies = canProxy(ProjectPermissionAgentVaultProxyActions.Delete);
  const hasMenu = canIssueTokens || canRevokeProxies || canDeleteProxies;
  const [sort, setSort] = useState<{
    columnId: string;
    direction: "asc" | "desc";
  }>({
    columnId: "createdAt",
    direction: "desc"
  });
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = usePageSize(TABLE, 20);
  const [dialog, setDialog] = useState<{ proxy?: TAgentVaultProxy }>();
  const [confirm, setConfirm] = useState<TConfirm>();
  const [proxyToken, setProxyToken] = useState<TAgentVaultProxyToken>();
  useAgentVaultCreateIntent(() => setDialog({}), canCreateProxies);

  const { data, isPending } = resources.useProxies(projectId, {
    orderBy: sort.columnId === "name" ? "name" : "createdAt",
    orderDirection: sort.direction,
    limit: perPage,
    offset: (page - 1) * perPage
  });
  const proxies = data?.proxies ?? [];
  const totalCount = data?.totalCount ?? 0;
  useResetPageHelper({ totalCount, offset: (page - 1) * perPage, setPage });
  const remove = resources.useDeleteProxy(projectId);
  const revoke = resources.useRevokeProxyAccess(projectId);
  const rotate = resources.useRotateProxyToken(projectId);
  const fetchCa = resources.useProxyCa();
  const isConfirmPending = rotate.isPending || revoke.isPending || remove.isPending;

  const downloadCa = async (proxy: TAgentVaultProxy) => {
    try {
      const ca = await fetchCa.mutateAsync(proxy.id);
      downloadTxtFile(`${proxy.name}-ca.pem`, ca.certificate);
    } catch (error) {
      failed("Failed to download the certificate authority", error);
    }
  };

  const columns: DataTableColumn<TAgentVaultProxy>[] = [
    {
      id: "name",
      header: "名称",
      primary: true,
      sortable: true,
      grow: true,
      minWidth: 200,
      text: (proxy) => proxy.name,
      render: (proxy) => (
        <span title={proxy.name} className={css.name}>
          {proxy.name}
        </span>
      ),
      secondary: (proxy) => descriptionLine(proxy.description)
    },
    {
      id: "status",
      header: "状态",
      width: 136,
      render: (proxy) => <ProxyStatus proxy={proxy} />
    },
    ...(showsSettings
      ? [
          {
            id: "trafficPolicy",
            header: "流量策略",
            width: 200,
            render: (proxy: TAgentVaultProxy) => <TrafficPolicy proxy={proxy} />
          } satisfies DataTableColumn<TAgentVaultProxy>
        ]
      : []),
    {
      id: "ca",
      header: "证书颁发机构",
      width: 248,
      render: (proxy) =>
        proxy.rootCaFingerprint ? (
          <Inline gap={4} align="center" wrap={false}>
            <Tooltip content={proxy.rootCaFingerprint}>
              <Meta mono tabIndex={0}>
                {truncateFingerprint(proxy.rootCaFingerprint)}
              </Meta>
            </Tooltip>
            <CopyButton
              value={proxy.rootCaFingerprint}
              label="复制证书颁发机构指纹"
            />
            <Tooltip content="下载证书颁发机构">
              <Button
                variant="ghost"
                size="icon-xs"
                iconOnly
                icon="download"
                onClick={(event) => {
                  event.stopPropagation();
                  downloadCa(proxy);
                }}
              >
                下载证书颁发机构
              </Button>
            </Tooltip>
          </Inline>
        ) : null
    },
    ...(showsSettings
      ? [
          {
            id: "createdAt",
            header: "已创建",
            sortable: true,
            width: 128,
            render: (proxy: TAgentVaultProxy) =>
              proxy.createdAt ? <DateCell value={proxy.createdAt} /> : null
          } satisfies DataTableColumn<TAgentVaultProxy>
        ]
      : [])
  ];

  const rowActions: DataTableRowActions<TAgentVaultProxy> | undefined =
    showsSettings || hasMenu
      ? {
          menuLabel: "Proxy options",
          inline: showsSettings
            ? [
                {
                  label: "编辑设置",
                  icon: "pencil",
                  onSelect: (proxy) => setDialog({ proxy })
                }
              ]
            : undefined,
          renderMenu: hasMenu
            ? (proxy) => (
                <ProxyMenu
                  canIssueTokens={canIssueTokens}
                  canRevoke={canRevokeProxies}
                  canDelete={canDeleteProxies}
                  onConfirm={(kind) => setConfirm({ kind, proxy })}
                />
              )
            : undefined
        }
      : undefined;

  const runConfirm = async ({ kind, proxy }: TConfirm) => {
    try {
      if (kind === "rotate") {
        const result = await rotate.mutateAsync(proxy.id);
        setProxyToken(result);
      } else if (kind === "revoke") {
        await revoke.mutateAsync(proxy.id);
        saved(`Proxy ${proxy.name} revoked`);
      } else {
        await remove.mutateAsync(proxy.id);
        saved(`Proxy ${proxy.name} deleted`);
      }
    } catch (error) {
      failed(`Failed to ${kind === "rotate" ? "rotate the proxy token" : `${kind} proxy`}`, error);
    }
    setConfirm(undefined);
  };

  return (
    <>
      <Stack gap={24}>
        <PageHeader
          title="代理"
          description="管理您的 Agent 请求所经过的代理。"
          badges={<DocumentationLink href={AgentVaultDocs.proxies} subject="proxies" />}
          actions={
            canCreateProxies ? (
              <Button variant="accent" icon="plus" onClick={() => setDialog({})}>
                创建代理
              </Button>
            ) : undefined
          }
        />
        <DataTable
          label="代理"
          rows={proxies}
          columns={columns}
          loading={isPending || isPermissionPending}
          getRowId={(proxy) => proxy.id}
          rowLabel={(proxy) => proxy.name}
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
              icon="server"
              title="暂无代理"
              description="创建代理并在 Agent 流量离开您网络的位置启动它。"
              actions={
                canCreateProxies ? (
                  <Button variant="outline" icon="plus" onClick={() => setDialog({})}>
                    创建代理
                  </Button>
                ) : undefined
              }
            />
          }
          pagination={
            totalCount > 0 ? (
              <Pagination
                label="代理页面"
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
        <ProxySettingsDialog
          key={dialog.proxy?.id ?? "new"}
          projectId={projectId}
          proxy={dialog.proxy}
          onCreated={setProxyToken}
          onOpenChange={(open) => !open && setDialog(undefined)}
        />
      )}
      <ProxyTokenDialog
        proxyToken={proxyToken}
        onOpenChange={(open) => !open && setProxyToken(undefined)}
      />
      <AlertDialog
        open={Boolean(confirm)}
        onOpenChange={(open) => !open && !isConfirmPending && setConfirm(undefined)}
      >
        <AlertDialogContent
          tone={confirm?.kind === "rotate" ? "neutral" : "danger"}
          pending={isConfirmPending}
          confirmText={confirm && confirm.kind !== "rotate" ? confirm.kind : undefined}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm ? CONFIRM_COPY[confirm.kind].title(confirm.proxy.name) : ""}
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

export const AgentVaultProxiesPage = () => {
  const { projectId } = useParams({ from: route });
  return (
    <TooltipProvider>
      <PageTitle title="代理" />
      <Proxies key={projectId} projectId={projectId} />
    </TooltipProvider>
  );
};
