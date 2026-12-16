import {
  type Dispatch,
  type HTMLAttributes,
  type ReactNode,
  type SetStateAction,
  useRef,
  useState
} from "react";
import { Badge, Count } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Card } from "@infisical/cipher/ui/card";
import { Combobox } from "@infisical/cipher/ui/combobox";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Item } from "@infisical/cipher/ui/item";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { MiddleTruncate } from "@infisical/cipher/ui/middle-truncate";
import { Pagination } from "@infisical/cipher/ui/pagination";
import { Select } from "@infisical/cipher/ui/select";
import { SettingsCard } from "@infisical/cipher/ui/settings-card";
import { SheetBody } from "@infisical/cipher/ui/sheet";
import { Skeleton } from "@infisical/cipher/ui/skeleton";
import { Switch } from "@infisical/cipher/ui/switch";
import { SmallText, StatusText } from "@infisical/cipher/ui/text";
import { Tooltip } from "@infisical/cipher/ui/tooltip";

import { type TAlert } from "@app/hooks/api/alerts/types";
import {
  PamAccessRequestStatus,
  PamAccessType,
  PamApproverType,
  PamNotificationEvent,
  type TPamAccessRequest,
  type TPamNotificationConfig
} from "@app/hooks/api/pam";
import { ProviderIcon } from "@app/pages/v4/components/provider-icon";

import { errorMessage, failed, saved } from "../../access/toast";
import { usePageSize } from "../../components/use-page-size";
import { useV4Adapter } from "../../data/adapters";
import { ApprovalRequestSheet } from "../PamApprovalRequestsPage/ApprovalRequestSheet";
import { isGrantActive, requesterSubtitle, requestStatus } from "../PamApprovalRequestsPage/status";
import { SheetSaveFooter } from "../sheet-save";
import { AutoApprovalCard } from "./auto-approval";
import {
  folderAutoApprovalScope,
  isRuleComplete,
  serializeAutoApprovalDraft,
  type TAutoApprovalDraft,
  toAutoApprovalConfig,
  toAutoApprovalDraft
} from "./auto-approval-draft";
import { ConfirmAction } from "./confirm-action";
import { FolderAlerts } from "./folder-alerts";
import { usePamDirectory } from "./members";

type Approver = { type: PamApproverType; id: string };
type ApproverRow = Approver & { name: string; subtitle?: string };

const TABLE_PREFERENCE = "pamFolderAccessRequestsTable";
const approverKey = ({ type, id }: Approver) => `${type}:${id}`;

const EVENT_LABELS: Record<PamNotificationEvent, string> = {
  [PamNotificationEvent.AccessRequested]: "Access requested",
  [PamNotificationEvent.AccessRequestApproved]: "Request approved",
  [PamNotificationEvent.AccessRequestDenied]: "Request denied",
  [PamNotificationEvent.AccessRequestBypassed]: "Break-glass used"
};

const STATUS_FILTERS = [
  { value: "all", label: "所有状态" },
  { value: PamAccessRequestStatus.Pending, label: "待审核" },
  { value: PamAccessRequestStatus.Approved, label: "已批准" },
  { value: PamAccessRequestStatus.Rejected, label: "已拒绝" }
];

const ApproverCard = ({
  title,
  label,
  rows,
  options,
  empty,
  onAdd,
  onRemove
}: {
  title: string;
  label: string;
  rows: ApproverRow[];
  options: { value: string; label: string; meta?: string }[];
  empty: ReactNode;
  onAdd: (approver: Approver) => void;
  onRemove: (approver: Approver) => void;
}) => {
  const columns: DataTableColumn<ApproverRow>[] = [
    {
      id: "name",
      header: "审批人",
      primary: true,
      grow: true,
      text: (row) => row.name,
      secondary: (row) => row.subtitle,
      render: (row) => row.name
    },
    {
      id: "type",
      header: "类型",
      width: 112,
      render: (row) => (
        <Badge tone="outline">{row.type === PamApproverType.User ? "用户" : "组"}</Badge>
      )
    },
    {
      id: "remove",
      header: "",
      width: 56,
      render: (row) => (
        <Button
          variant="ghost"
          size="icon-xs"
          icon="trash"
          iconOnly
          aria-label={`移除 ${row.name}`}
          onClick={() => onRemove(row)}
        />
      )
    }
  ];
  return (
    <Card
      variant="framed"
      flush
      title={title}
      badges={<Count tone="hue">{rows.length}</Count>}
      action={
        <Combobox
          label={`添加 ${label}`}
          width="sm"
          align="end"
          placeholder="添加用户或用户组"
          emptyText="没有剩余的用户或用户组。请先在“权限”下将其添加到此文件夹。"
          options={options}
          value=""
          onChange={(value) => {
            const [type, id] = value.split(":");
            if (type && id) onAdd({ type: type as PamApproverType, id });
          }}
        />
      }
    >
      <DataTable
        label={title}
        rows={rows}
        columns={columns}
        getRowId={approverKey}
        rowLabel={(row) => row.name}
        empty={empty}
      />
    </Card>
  );
};

const EmailApproversCard = ({
  checked,
  disabled,
  onChange
}: {
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}) => (
  <SettingsCard title="审批人邮箱">
    <Switch
      layout="row"
      label="有新请求时邮件通知审批人"
      description="审批人始终会收到应用内通知。"
      checked={checked}
      disabled={disabled}
      onCheckedChange={onChange}
    />
  </SettingsCard>
);

const LegacyNotifications = ({
  configs,
  slugById,
  onChange
}: {
  configs: TPamNotificationConfig[];
  slugById: Record<string, string>;
  onChange: (configs: TPamNotificationConfig[]) => void;
}) => (
  <Card
    variant="framed"
    title="Slack 通知"
    badges={
      <Inline gap={4}>
        <Badge tone="soft">旧版</Badge>
        <Count tone="hue">{configs.length}</Count>
      </Inline>
    }
    hint="These keep posting, but can no longer be added or edited."
  >
    <Stack gap={8}>
      {configs.length === 0 ? (
        <EmptyState
          size="sm"
          media="bare"
          icon="bell"
          title="已移除所有 Slack 通知"
          description="保存更改以应用。"
        />
      ) : (
        configs.map((config, index) => (
          <Item
            key={config.workflowIntegrationId}
            variant="outline"
            size="sm"
            icon="megaphone"
            title={slugById[config.workflowIntegrationId] ?? "Slack 工作区"}
            actions={
              <Button
                variant="ghost"
                size="icon-xs"
                icon="trash"
                iconOnly
                aria-label="移除 Slack 通知"
                onClick={() => onChange(configs.filter((_, position) => position !== index))}
              />
            }
          >
            <SmallText muted>{`${config.channels.map(({ name }) => `#${name}`).join(", ") || "No channels"}。将在 ${config.events
              .map((event) => EVENT_LABELS[event] ?? event)
              .join(", ")
              .toLowerCase()} 时发送通知。`}</SmallText>
          </Item>
        ))
      )}
    </Stack>
  </Card>
);

const breakGlassBadge = (request: TPamAccessRequest) =>
  request.isBreakGlass ? (
    <Badge
      reason={request.bypassReason ? `Reason: "${request.bypassReason}"` : undefined}
      tone="bad"
      icon="shield"
    >
      应急访问
    </Badge>
  ) : undefined;

const FolderRequests = ({ folderId, canRevoke }: { folderId: string; canRevoke: boolean }) => {
  const pam = useV4Adapter("pam");
  const pamAccess = useV4Adapter("pamAccess");
  const { data: accountTypes = [] } = pam.useAccountTypes();
  const revoke = pam.useRevokeAccessRequest();
  const [page, setPage] = useState(1);
  const [perPage, setPerPage, showPagination] = usePageSize(TABLE_PREFERENCE, 10);
  const [status, setStatus] = useState("all");
  const [revoking, setRevoking] = useState<TPamAccessRequest | null>(null);
  const [selected, setSelected] = useState<TPamAccessRequest>();
  const { data, isPending } = pamAccess.useFolderAccessRequests({
    folderId,
    status: status === "all" ? undefined : status,
    offset: (page - 1) * perPage,
    limit: perPage
  });
  const requests = data?.requests ?? [];
  const total = data?.totalCount ?? 0;
  const typeMap = new Map(accountTypes.map((meta) => [meta.type, meta]));

  const columns: DataTableColumn<TPamAccessRequest>[] = [
    {
      id: "requester",
      header: "请求者",
      primary: true,
      grow: true,
      valign: "top",
      text: (request) => request.requesterName,
      secondary: (request) => requesterSubtitle(request) || undefined,
      render: (request) => request.requesterName
    },
    {
      id: "account",
      header: "账户",
      width: 176,
      valign: "top",
      text: (request) => request.accountName ?? "",
      render: (request) => {
        const meta = request.accountType ? typeMap.get(request.accountType) : undefined;
        return (
          <Inline gap={8} align="center" wrap={false}>
            {meta && <ProviderIcon icon={meta.icon} alt={meta.name} size="sm" />}
            <MiddleTruncate text={request.accountName ?? "未知账户"} />
          </Inline>
        );
      }
    },
    {
      id: "requesting",
      header: "正在请求",
      width: 112,
      valign: "top",
      render: (request) =>
        request.accessType === PamAccessType.Credential ? (
          <Badge tone="warn">凭据</Badge>
        ) : (
          <Badge tone="soft">会话</Badge>
        )
    },
    {
      id: "status",
      header: "状态",
      width: 248,
      valign: "top",
      render: (request) => {
        const info = requestStatus(request);
        const rule = request.autoApproval?.rules.find(
          ({ id }) => id === request.autoApproval?.approvedByRuleId
        );
        const label = (
          <StatusText tone={info.tone} icon={info.icon} tabIndex={request.autoApprovedAt ? 0 : -1}>
            {info.label}
          </StatusText>
        );
        return request.autoApprovedAt ? (
          <Tooltip content={`已由规则“${rule?.name ?? "auto-approval"}”审批通过`}>
            {label}
          </Tooltip>
        ) : (
          label
        );
      },
      badges: breakGlassBadge
    },
    ...(canRevoke
      ? [
          {
            id: "revoke",
            header: "",
            width: 56,
            valign: "top" as const,
            render: (request: TPamAccessRequest) =>
              isGrantActive(request) && request.grantId ? (
                <Button
                  variant="ghost"
                  size="icon-xs"
                  icon="x"
                  iconOnly
                  aria-label="撤销访问"
                  onClick={(event) => {
                    event.stopPropagation();
                    setRevoking(request);
                  }}
                />
              ) : (
                false
              )
          }
        ]
      : [])
  ];

  return (
    <>
      <Card
        variant="framed"
        flush
        title="访问请求"
        badges={<Count tone="hue">{total}</Count>}
        action={
          <Select
            label="按状态筛选"
            value={status}
            options={STATUS_FILTERS}
            onValueChange={(next) => {
              setStatus(next);
              setPage(1);
            }}
          />
        }
      >
        <DataTable
          label="文件夹访问请求"
          rows={requests}
          columns={columns}
          loading={isPending}
          loadingRows={3}
          getRowId={(request) => request.id}
          rowLabel={(request) => `${request.requesterName}, ${request.accountName ?? "account"}`}
          rowProps={(request) =>
            request.status === PamAccessRequestStatus.Approved
              ? {
                  tabIndex: 0,
                  onClick: () => setSelected(request),
                  onKeyDown: (event) => {
                    if (event.key === "Enter" && event.target === event.currentTarget)
                      setSelected(request);
                  }
                }
              : {}
          }
          empty={
            <EmptyState
              size="sm"
              media="bare"
              icon="inbox"
              title={status === "all" ? "暂无访问请求" : "没有处于此状态的请求"}
            />
          }
          pagination={
            showPagination(total) ? (
              <Pagination
                label="访问请求页面"
                variant="compact"
                page={page}
                total={total}
                pageSize={perPage}
                pageSizeOptions={[10, 20, 50, 100]}
                onPageChange={setPage}
                onPageSizeChange={(size) => {
                  setPerPage(size);
                  setPage(1);
                }}
              />
            ) : undefined
          }
        />
      </Card>
      <ApprovalRequestSheet
        request={selected}
        canRevokeGrants={canRevoke}
        onOpenChange={(open) => !open && setSelected(undefined)}
      />
      <ConfirmAction
        open={Boolean(revoking)}
        onOpenChange={(open) => !open && setRevoking(null)}
        title="吊销访问权限？"
        description={`${revoking?.requesterName ?? "This requester"} 将立即失去对 ${revoking?.accountName ?? "the account"} 的访问权限。`}
        confirmText="撤销"
        action="Revoke"
        onConfirm={async () => {
          if (!revoking?.grantId) return false;
          try {
            await revoke.mutateAsync({ grantId: revoking.grantId });
            saved("Access revoked");
            return true;
          } catch (error) {
            failed("Failed to revoke access", error);
            return false;
          }
        }}
      />
    </>
  );
};

type Draft = {
  approvers: Approver[];
  breakGlass: Approver[];
  notifications: TPamNotificationConfig[];
  autoApproval: TAutoApprovalDraft;
  emailApprovers: boolean;
};

const draftChanges = (draft: Draft, current: Draft) => ({
  emailApprovers: draft.emailApprovers !== current.emailApprovers,
  notifications: JSON.stringify(draft.notifications) !== JSON.stringify(current.notifications),
  autoApproval:
    serializeAutoApprovalDraft(draft.autoApproval) !==
    serializeAutoApprovalDraft(current.autoApproval),
  any:
    draft.emailApprovers !== current.emailApprovers ||
    JSON.stringify(draft.approvers) !== JSON.stringify(current.approvers) ||
    JSON.stringify(draft.breakGlass) !== JSON.stringify(current.breakGlass) ||
    JSON.stringify(draft.notifications) !== JSON.stringify(current.notifications) ||
    serializeAutoApprovalDraft(draft.autoApproval) !==
      serializeAutoApprovalDraft(current.autoApproval)
});

const ApprovalsEditor = ({
  folderId,
  panel,
  canRevoke,
  initialDraft: savedState,
  slugById,
  onDirtyChange,
  onOpenAlert
}: {
  folderId: string;
  panel: HTMLAttributes<HTMLDivElement>;
  canRevoke: boolean;
  initialDraft: Draft;
  slugById: Record<string, string>;
  onDirtyChange: (dirty: boolean) => void;
  onOpenAlert: (alert?: TAlert) => void;
}) => {
  const pamAccess = useV4Adapter("pamAccess");
  const directory = usePamDirectory();
  const { data: folderMembers } = pamAccess.useFolderMembers(folderId);
  const scope = folderAutoApprovalScope(folderId);
  const { data: catalog } = pamAccess.useAutoApprovalCatalog(scope);
  const setConfig = pamAccess.useSetApprovalConfig();
  const [edited, setEdited] = useState<Draft | null>(null);
  const draft = edited ?? savedState;
  const latest = useRef(savedState);
  const [showErrors, setShowErrors] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string>();
  const { approvers, breakGlass, notifications, autoApproval, emailApprovers } = draft;
  const changes = draftChanges(draft, savedState);
  const dirty = changes.any;

  const commit = (next: Draft) => {
    latest.current = next;
    setEdited(next);
    onDirtyChange(draftChanges(next, savedState).any);
  };
  const change = (patch: Partial<Draft>) => commit({ ...latest.current, ...patch });
  const setAutoApproval: Dispatch<SetStateAction<TAutoApprovalDraft>> = (action) =>
    change({
      autoApproval: typeof action === "function" ? action(latest.current.autoApproval) : action
    });
  const reset = () => {
    commit(savedState);
    setShowErrors(false);
    setFormError(undefined);
  };

  const memberUserIds = new Set(
    (folderMembers?.users ?? []).flatMap(({ userId }) => (userId ? [userId] : []))
  );
  const memberGroupIds = new Set(
    (folderMembers?.groups ?? []).flatMap(({ groupId }) => (groupId ? [groupId] : []))
  );
  const optionsExcluding = (selected: Approver[]) => {
    const taken = new Set(selected.map(approverKey));
    return [
      ...directory.groups
        .filter(({ id }) => memberGroupIds.has(id) && !taken.has(`group:${id}`))
        .map(({ id, name }) => ({ value: `group:${id}`, label: name, meta: "Group" })),
      ...directory.users
        .filter(({ id }) => memberUserIds.has(id) && !taken.has(`user:${id}`))
        .map(({ id, name, email }) => ({ value: `user:${id}`, label: name, meta: email }))
    ];
  };
  const toRows = (list: Approver[]): ApproverRow[] =>
    list.map((approver) => {
      if (approver.type === PamApproverType.User) {
        const user = directory.userMap.get(approver.id);
        return { ...approver, name: user?.name ?? approver.id, subtitle: user?.email };
      }
      return { ...approver, name: directory.groupMap.get(approver.id) ?? approver.id };
    });
  const without = (list: Approver[], target: Approver) =>
    list.filter((entry) => approverKey(entry) !== approverKey(target));

  const save = async () => {
    if (breakGlass.length > 0 && approvers.length === 0 && autoApproval.rules.length === 0) {
      setFormError("Break-glass users need approvers or auto-approval rules to skip.");
      return;
    }
    if (autoApproval.rules.some((rule) => !isRuleComplete(rule, catalog?.connections))) {
      setShowErrors(true);
      setFormError("Finish the auto-approval rules before saving.");
      requestAnimationFrame(() =>
        bodyRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
      );
      return;
    }
    setFormError(undefined);
    setSaving(true);
    try {
      await setConfig.mutateAsync({
        folderId,
        steps: [{ approvers }],
        breakGlassUsers: breakGlass,
        ...(changes.emailApprovers ? { emailApproversOnRequest: emailApprovers } : {}),
        notificationConfigs: changes.notifications ? notifications : undefined,
        autoApproval: changes.autoApproval ? toAutoApprovalConfig(autoApproval) : undefined
      });
      onDirtyChange(false);
      saved("Approval configuration saved");
    } catch (error) {
      failed("Failed to save approval configuration", error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <SheetBody ref={bodyRef} {...panel}>
        <Stack gap={16}>
          <AutoApprovalCard
            scope={scope}
            draft={autoApproval}
            onChange={setAutoApproval}
            showErrors={showErrors}
            hasApprovers={approvers.length > 0}
          />
          <ApproverCard
            title="审批人"
            label="审批人"
            rows={toRows(approvers)}
            options={optionsExcluding(approvers)}
            empty={
              <EmptyState
                size="sm"
                media="bare"
                icon="users"
                title="暂无审批人"
                description="仅文件夹成员可以审批请求。"
              />
            }
            onAdd={(approver) => change({ approvers: [...latest.current.approvers, approver] })}
            onRemove={(approver) =>
              change({ approvers: without(latest.current.approvers, approver) })
            }
          />
          <EmailApproversCard
            checked={emailApprovers}
            disabled={saving}
            onChange={(checked) => change({ emailApprovers: checked })}
          />
          <ApproverCard
            title="应急访问用户"
            label="应急用户"
            rows={toRows(breakGlass)}
            options={optionsExcluding(breakGlass)}
            empty={
              <EmptyState
                size="sm"
                media="bare"
                icon="shield"
                title="无紧急访问用户"
                description="没有人可以绕过此文件夹的审批。每次使用都会被审计，并发送邮件通知被跳过的审批人。"
              />
            }
            onAdd={(approver) => change({ breakGlass: [...latest.current.breakGlass, approver] })}
            onRemove={(approver) =>
              change({ breakGlass: without(latest.current.breakGlass, approver) })
            }
          />
          <FolderAlerts folderId={folderId} onOpen={onOpenAlert} />
          {savedState.notifications.length > 0 && (
            <LegacyNotifications
              configs={notifications}
              slugById={slugById}
              onChange={(next) => change({ notifications: next })}
            />
          )}
          <FolderRequests folderId={folderId} canRevoke={canRevoke} />
        </Stack>
      </SheetBody>
      <SheetSaveFooter
        dirty={dirty}
        pending={saving}
        error={formError}
        onDiscard={reset}
        onSave={save}
      />
    </>
  );
};

export const FolderApprovals = ({
  folderId,
  panel,
  canRevoke,
  onDirtyChange,
  onOpenAlert
}: {
  folderId: string;
  panel: HTMLAttributes<HTMLDivElement>;
  canRevoke: boolean;
  onDirtyChange: (dirty: boolean) => void;
  onOpenAlert: (alert?: TAlert) => void;
}) => {
  const { data: config, error } = useV4Adapter("pamAccess").useApprovalConfig(folderId);
  if (!config && error)
    return (
      <SheetBody {...panel}>
        <EmptyState
          size="sm"
          icon="alert"
          title="无法加载审批"
          description={errorMessage(error) || "关闭面板并重试。"}
        />
      </SheetBody>
    );
  if (!config)
    return (
      <SheetBody {...panel}>
        <Stack gap={12}>
          <Skeleton height={32} width={240} />
          <Skeleton height={160} />
        </Stack>
      </SheetBody>
    );
  const stored: Draft = {
    approvers: (config.steps?.[0]?.approvers ?? []).map(({ type, id }) => ({ type, id })),
    breakGlass: (config.breakGlassUsers ?? []).map(({ type, id }) => ({ type, id })),
    notifications: (config.notificationConfigs ?? []).map(
      ({ workflowIntegrationId, channels, events }) => ({ workflowIntegrationId, channels, events })
    ),
    autoApproval: toAutoApprovalDraft(config.autoApproval),
    emailApprovers: config.emailApproversOnRequest ?? true
  };
  return (
    <ApprovalsEditor
      key={JSON.stringify(stored)}
      folderId={folderId}
      panel={panel}
      canRevoke={canRevoke}
      initialDraft={stored}
      slugById={Object.fromEntries(
        (config.notificationConfigs ?? []).map((entry) => [
          entry.workflowIntegrationId,
          entry.integrationSlug
        ])
      )}
      onDirtyChange={onDirtyChange}
      onOpenAlert={onOpenAlert}
    />
  );
};
