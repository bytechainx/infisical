import { useState } from "react";
import { Alert, AlertDescription } from "@infisical/cipher/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@infisical/cipher/ui/alert-dialog";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Card } from "@infisical/cipher/ui/card";
import {
  DataTable,
  type DataTableColumn,
  type DataTableRowActions
} from "@infisical/cipher/ui/data-table";
import { DropdownMenuItem, DropdownMenuSeparator } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Icon } from "@infisical/cipher/ui/icon";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { RowButton } from "@infisical/cipher/ui/row-link";
import { Meta } from "@infisical/cipher/ui/text";
import { Tooltip } from "@infisical/cipher/ui/tooltip";
import { format } from "date-fns";

import {
  OrgPermissionMemberActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import {
  ProjectPermissionActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import {
  CertificateAlertResourceType,
  type TAlert,
  type TCertificateAlertEventType
} from "@app/hooks/api/alerts/types";
import { ProjectMembershipRole } from "@app/hooks/api/roles/types";

import { useOrgPermission } from "../../access/permissions";
import { saved } from "../../access/toast";
import { copyText } from "../../clipboard";
import { useV4Adapter } from "../../data/adapters";
import {
  ALERT_EVENT_LABELS,
  FILTER_DEFINITIONS,
  formatAlertBefore,
  formatRunTimestamp,
  fromApiEventType,
  getAllFiltersLabel,
  getFilterKinds,
  getFilterName,
  LAST_RUN_BADGES,
  toConditionNames,
  toMemberEmails
} from "./alert-model";
import { AlertDetailsSheet, AlertWizard, FilterValue } from "./alert-sheet";
import { RESTRICTED, useCertManagerSettingsScope, useSettingsPermission } from "./shared";

const CREATE_RESTRICTED = "Only Certificate Management admins can create these alerts";

const FILTER_VALUES_SHOWN = 2;

const FiltersSummary = ({ alert }: { alert: TAlert }) => {
  const eventType = alert.eventType as TCertificateAlertEventType;
  const conditionNames = toConditionNames(alert);
  const active = getFilterKinds(eventType).flatMap((kind) => {
    const ids: string[] = alert.condition?.[kind] ?? [];
    return ids.length ? [{ kind, ids }] : [];
  });
  if (!active.length) return <Meta mono={false}>{getAllFiltersLabel(eventType)}</Meta>;
  const detail = active
    .map(
      ({ kind, ids }) =>
        `${FILTER_DEFINITIONS[kind].label}: ${ids.map((id) => getFilterName(kind, id, conditionNames)).join(", ")}`
    )
    .join(". ");
  const values = active.flatMap(({ kind, ids }) => ids.map((id) => ({ kind, id })));
  const hidden = values.length - FILTER_VALUES_SHOWN;
  return (
    <Inline gap={4} align="center" wrap={false}>
      {values.slice(0, FILTER_VALUES_SHOWN).map(({ kind, id }) => (
        <FilterValue key={id} kind={kind} id={id} name={conditionNames[id]} linked />
      ))}
      {hidden > 0 && (
        <Tooltip content={detail}>
          <Meta tabIndex={0}>{`+${hidden}`}</Meta>
        </Tooltip>
      )}
    </Inline>
  );
};

type Opened = { alert?: TAlert; session: number; mode: "edit" | "view" };

export const AlertsTab = () => {
  const { orgId, projectId } = useCertManagerSettingsScope();
  const { permission } = useSettingsPermission();
  const { permission: orgPermission } = useOrgPermission();
  const { data: access } = useV4Adapter("certificates").useProjectPermission({ projectId });
  const settings = useV4Adapter("certManagerSettings");
  const certificateAlerts = settings.useAlerts({
    resourceType: CertificateAlertResourceType.CertificateManager,
    projectId
  });
  const signerAlerts = settings.useAlerts({
    resourceType: CertificateAlertResourceType.Signer,
    projectId
  });
  const caAlerts = settings.useAlerts({
    resourceType: CertificateAlertResourceType.CertificateAuthority,
    projectId
  });
  const updateAlert = settings.useUpdateAlert();
  const deleteAlert = settings.useDeleteAlert();
  const hasEnterprise = settings.useHasEnterpriseAlerting(orgId).data ?? false;
  const [opened, setOpened] = useState<Opened>({ session: 0, mode: "edit" });
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [viewing, setViewing] = useState<TAlert>();
  const [deleting, setDeleting] = useState<TAlert>();
  const [pending, setPending] = useState(false);

  const canReadMembers = orgPermission.can(
    OrgPermissionMemberActions.Read,
    OrgPermissionSubjects.Member
  );
  const orgUsers = settings.useAlertOrgUsers(orgId, {
    enabled: (isWizardOpen || Boolean(viewing)) && canReadMembers
  });
  const members = toMemberEmails(orgUsers.data);
  const isMembersPending = canReadMembers && orgUsers.isPending;

  const isAdmin = (access?.memberships ?? []).some((membership) =>
    membership.roles.some((role) => role.role === ProjectMembershipRole.Admin)
  );
  const canCreate =
    isAdmin && permission.can(ProjectPermissionActions.Create, ProjectPermissionSub.PkiAlerts);
  const canEdit =
    isAdmin && permission.can(ProjectPermissionActions.Edit, ProjectPermissionSub.PkiAlerts);
  const canDelete = permission.can(ProjectPermissionActions.Delete, ProjectPermissionSub.PkiAlerts);

  const alerts = [
    ...(certificateAlerts.data ?? []),
    ...(signerAlerts.data ?? []),
    ...(caAlerts.data ?? [])
  ].map((alert) => ({
    ...alert,
    eventType: fromApiEventType(alert.eventType)
  }));
  const isLoading = certificateAlerts.isPending || signerAlerts.isPending || caAlerts.isPending;
  const isError = Boolean(certificateAlerts.error || signerAlerts.error || caAlerts.error);

  const openWizard = (alert?: TAlert) => {
    setOpened((current) => ({ alert, session: current.session + 1, mode: "edit" }));
    setIsWizardOpen(true);
  };
  const activate = (alert: TAlert) => (canEdit ? openWizard(alert) : setViewing(alert));

  const toggle = async (alert: TAlert) => {
    await updateAlert.mutateAsync({ alertId: alert.id, enabled: !alert.enabled });
    saved(`Alert "${alert.name}" ${alert.enabled ? "disabled" : "enabled"}`);
  };

  const columns: DataTableColumn<TAlert>[] = [
    {
      id: "name",
      header: "名称",
      primary: true,
      grow: true,
      maxWidth: 280,
      text: (alert) => alert.name,
      render: (alert) => <RowButton onClick={() => activate(alert)}>{alert.name}</RowButton>,
      secondary: (alert) => alert.description
    },
    {
      id: "type",
      header: "告警类型",
      render: (alert) =>
        ALERT_EVENT_LABELS[alert.eventType as TCertificateAlertEventType] ?? alert.eventType
    },
    {
      id: "status",
      header: "状态",
      render: (alert) => (
        <Badge tone={alert.enabled ? "ok" : "outline"}>
          {alert.enabled ? "已启用" : "已禁用"}
        </Badge>
      )
    },
    { id: "filters", header: "筛选条件", render: (alert) => <FiltersSummary alert={alert} /> },
    {
      id: "before",
      header: "提前告警",
      render: (alert) =>
        formatAlertBefore(alert.condition?.alertBefore) ?? <Meta mono={false}>无</Meta>
    },
    {
      id: "last-run",
      header: "上次运行",
      render: (alert) =>
        alert.lastRun ? (
          <Inline gap={8} align="center" wrap={false}>
            <Badge tone={LAST_RUN_BADGES[alert.lastRun.status].tone}>
              {LAST_RUN_BADGES[alert.lastRun.status].label}
            </Badge>
            <Tooltip content={formatRunTimestamp(alert.lastRun.timestamp)}>
              <Meta mono={false}>{format(new Date(alert.lastRun.timestamp), "MMM d, HH:mm")}</Meta>
            </Tooltip>
          </Inline>
        ) : (
          <Meta mono={false}>从不</Meta>
        )
    }
  ];

  const rowActions: DataTableRowActions<TAlert> = {
    inline: [
      canEdit
        ? { label: "编辑", icon: "settings", onSelect: (alert) => openWizard(alert) }
        : { label: "查看详情", icon: "eye", onSelect: setViewing }
    ],
    renderMenu: (alert) => (
      <>
        <DropdownMenuItem
          onSelect={async () => {
            if (await copyText(alert.id)) saved("Alert ID copied");
          }}
        >
          <Icon name="copy" />
          复制 ID
        </DropdownMenuItem>
        <DropdownMenuItem
          disabledReason={canEdit ? undefined : RESTRICTED}
          onSelect={() => toggle(alert).catch(() => undefined)}
        >
          <Icon name={alert.enabled ? "x" : "check"} />
          {alert.enabled ? "禁用" : "启用"}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          disabledReason={canDelete ? undefined : RESTRICTED}
          onSelect={() => setDeleting(alert)}
        >
          <Icon name="trash" />
          删除
        </DropdownMenuItem>
      </>
    )
  };

  const hasRows = isLoading || alerts.length > 0;
  return (
    <Stack gap={16}>
      {isError && (
        <Alert tone="warn" title="部分告警无法加载">
          <AlertDescription>
            请重新加载页面以重试。加载失败的告警未列出。
          </AlertDescription>
        </Alert>
      )}
      <Card
        variant="framed"
        title="告警"
        action={
          <Button
            variant="outline"
            icon="plus"
            disabledReason={canCreate ? undefined : CREATE_RESTRICTED}
            onClick={() => openWizard()}
          >
            创建告警
          </Button>
        }
      >
        {hasRows ? (
          <DataTable
            label="告警"
            rows={alerts}
            columns={columns}
            rowActions={rowActions}
            getRowId={(alert) => alert.id}
            rowLabel={(alert) => alert.name}
            loading={isLoading}
            loadingRows={3}
          />
        ) : (
          !isError && (
            <EmptyState
              icon="bell"
              title="暂无告警"
              description="创建一个以接收证书管理中的证书事件通知。"
            />
          )
        )}
      </Card>
      {!isMembersPending && opened.session > 0 && (
        <AlertWizard
          key={opened.session}
          open={isWizardOpen}
          onOpenChange={setIsWizardOpen}
          alert={opened.alert}
          projectId={projectId}
          members={members}
          hasEnterprise={hasEnterprise}
        />
      )}
      <AlertDetailsSheet alert={viewing} members={members} onClose={() => setViewing(undefined)} />
      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(undefined)}
      >
        <AlertDialogContent tone="danger" confirmText="删除" pending={pending}>
          <AlertDialogHeader>
            <AlertDialogTitle>删除 {deleting?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              该告警及其通知渠道将被删除，且不再发送通知。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={async (event) => {
                event.preventDefault();
                if (!deleting) return;
                setPending(true);
                try {
                  await deleteAlert.mutateAsync({ alertId: deleting.id });
                  saved(`Alert "${deleting.name}" deleted`);
                  setDeleting(undefined);
                } finally {
                  setPending(false);
                }
              }}
            >
              删除告警
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Stack>
  );
};
