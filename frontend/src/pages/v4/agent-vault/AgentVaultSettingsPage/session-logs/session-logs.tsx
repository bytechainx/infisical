import { type ReactNode, useEffect, useState } from "react";
import { Alert } from "@infisical/cipher/ui/alert";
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
import { Button } from "@infisical/cipher/ui/button";
import { Code } from "@infisical/cipher/ui/code";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "@infisical/cipher/ui/dropdown-menu";
import { Field, FieldGroup } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { Select } from "@infisical/cipher/ui/select";
import { SettingsCard } from "@infisical/cipher/ui/settings-card";
import { Switch } from "@infisical/cipher/ui/switch";

import {
  ProjectPermissionActions,
  ProjectPermissionAppConnectionActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import {
  canTurnOnAgentVaultSessionLogs,
  getAgentVaultSessionLogRetentionDays,
  isAgentVaultSessionLogBlockedByPlan,
  isAgentVaultSessionLogStorageOnPlan
} from "@app/helpers/agentVaultSessionLogs";
import { AWS_REGIONS } from "@app/helpers/appConnections";
import { AgentVaultSessionLogStorageType } from "@app/hooks/api/agentVault/enums";
import type {
  TAgentVaultSessionLogReadAccess,
  TAgentVaultSessionLogSettings,
  TAgentVaultSessionLogSettingsState,
  TUpdateAgentVaultSessionLogSettingsDTO
} from "@app/hooks/api/agentVault/types";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import {
  buildSessionLogSchema,
  needsSessionLogUpgrade,
  S3_BUCKET_NAME,
  toStorage,
  type TSessionLogFormValues
} from "@app/pages/agent-vault/AgentVaultSettingsPage/components/SessionLogModal.utils";

import { useProjectPermission } from "../../../access/permissions";
import { useProjectScope } from "../../../access/project/scope";
import { failed, saved } from "../../../access/toast";
import { ConnectionCombobox } from "../../../components/connection-combobox";
import { useConnectionCreateAction } from "../../../components/connection-create-action";
import { RegionCombobox } from "../../../components/region-combobox";
import { useV4Adapter } from "../../../data/adapters";
import type { TSessionLogPlan } from "../../../data/agent-vault-settings/contract";
import { AwsSetupDialog, HostBlockedMessage } from "./aws-setup-dialog";
import {
  EditCredentialsDialog,
  SessionLogConnectionsSheet,
  useConnectionPermissions
} from "./connections";
import { UpgradeDialog } from "./upgrade-dialog";

const noop = () => {};

const SESSION_LOGS_DOCS =
  "https://infisical.com/docs/documentation/platform/agent-vault/session-logs";

type AwsSetupTarget = { bucket: string | null; keyPrefix: string | null; unsaved?: boolean };

const externalOf = (settings: TAgentVaultSessionLogSettings | null | undefined) =>
  settings?.storage.type === AgentVaultSessionLogStorageType.External ? settings.storage : null;

const READ_ACCESS_ALERTS: Record<
  Exclude<TAgentVaultSessionLogReadAccess, "readable">,
  { title: string; message: (host: string) => ReactNode; action?: string }
> = {
  "cors-missing": {
    title: "无法回读会话日志",
    message: () => "The bucket they're stored in isn't allowing requests from this origin.",
    action: "View CORS rule"
  },
  "access-denied": {
    title: "无法回读会话日志",
    message: () => "The AWS connection isn't allowed to read from the bucket they're stored in.",
    action: "View IAM policy"
  },
  "host-blocked": {
    title: "会话日志存储已被阻止",
    message: (host) => <HostBlockedMessage host={host} />
  }
};

const TurnOffButton = ({ onTurnOff }: { onTurnOff: () => Promise<void> }) => {
  const [pending, setPending] = useState(false);
  return (
    <Button
      variant="ghost"
      size="sm"
      loading={pending}
      onClick={async () => {
        setPending(true);
        try {
          await onTurnOff();
        } finally {
          setPending(false);
        }
      }}
    >
      关闭
    </Button>
  );
};

const SessionLogAlerts = ({
  state,
  plan,
  onUpgrade,
  onAwsSetup,
  onTurnOff
}: {
  state: TAgentVaultSessionLogSettingsState;
  plan: TSessionLogPlan;
  onUpgrade: (type: AgentVaultSessionLogStorageType) => void;
  onAwsSetup: (target: AwsSetupTarget) => void;
  onTurnOff?: () => Promise<void>;
}) => {
  const { orgId, projectId } = useProjectScope();
  const adapter = useV4Adapter("agentVaultSettings");
  const { data: health } = adapter.useSessionLogHealth(orgId, projectId);
  const { data: readCheck } = adapter.useSessionLogReadCheck(orgId, projectId);
  const { settings } = state;
  const storageType = settings?.storage.type ?? AgentVaultSessionLogStorageType.External;
  const isOnPlan = (type: AgentVaultSessionLogStorageType) =>
    isAgentVaultSessionLogStorageOnPlan(type, plan);
  const isDefaultUsable =
    state.defaultStorage.configured && isOnPlan(AgentVaultSessionLogStorageType.Default);
  const isBlockedByPlan = isAgentVaultSessionLogBlockedByPlan(settings, plan);
  const external = externalOf(settings);
  const readAlert =
    readCheck && readCheck.status !== "readable" ? READ_ACCESS_ALERTS[readCheck.status] : null;

  let planAlert: { title: string; message: string } | null = null;
  // Default storage can be on without anyone choosing it, so its message can't say the plan "no longer" includes it.
  if (isBlockedByPlan && storageType === AgentVaultSessionLogStorageType.Default) {
    planAlert = {
      title: "未记录会话日志",
      message: `Your plan doesn't include default storage. Upgrade to record and view them${
        isOnPlan(AgentVaultSessionLogStorageType.External) ? ", or switch to external storage" : ""
      }.`
    };
  } else if (isBlockedByPlan) {
    planAlert = {
      title: "您当前的方案不再包含外部存储",
      message: `Upgrade to see recorded logs and keep recording. Recorded logs stay in your bucket.${
        isDefaultUsable ? " You can also switch to default storage." : ""
      }`
    };
  }

  return (
    <>
      {health?.connectionError && (
        <Alert tone="bad" title="会话日志存储无法正常工作">
          {health.connectionError}
        </Alert>
      )}
      {planAlert && (
        <Alert
          tone="warn"
          title={planAlert.title}
          actions={
            <>
              <Button variant="outline" size="sm" onClick={() => onUpgrade(storageType)}>
                升级
              </Button>
              {onTurnOff && <TurnOffButton onTurnOff={onTurnOff} />}
            </>
          }
        >
          {planAlert.message}
        </Alert>
      )}
      {/* While the storage is broken, fixing it comes first, so its error shows alone. */}
      {!health?.connectionError && readAlert && (
        <Alert
          tone="warn"
          title={readAlert.title}
          actions={
            readAlert.action && (
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  onAwsSetup({
                    bucket: external?.bucket ?? null,
                    keyPrefix: external?.keyPrefix ?? null
                  })
                }
              >
                {readAlert.action}
              </Button>
            )
          }
        >
          {readAlert.message(readCheck?.host ?? "")}
        </Alert>
      )}
    </>
  );
};

const initialValues = (
  state: TAgentVaultSessionLogSettingsState,
  isRecording: boolean,
  isDefaultUsable: boolean
): TSessionLogFormValues => {
  const current = state.settings;
  const external = externalOf(current);
  // Storage the plan leaves out records nothing, so the form opens off, as the status says. An off row holds
  // default storage without anyone picking it, so off starts on what the plan allows.
  const unchosenStorageType = isDefaultUsable
    ? AgentVaultSessionLogStorageType.Default
    : AgentVaultSessionLogStorageType.External;
  return {
    enabled: isRecording,
    storageType: isRecording && current ? current.storage.type : unchosenStorageType,
    appConnectionId: external?.appConnectionId ?? "",
    bucket: external?.bucket ?? "",
    region: external?.region ?? AWS_REGIONS[0].slug,
    keyPrefix: external?.keyPrefix ?? ""
  };
};

const isSameValues = (a: TSessionLogFormValues, b: TSessionLogFormValues) =>
  (Object.keys(a) as (keyof TSessionLogFormValues)[]).every((key) => a[key] === b[key]);

const SessionLogSettingsCard = ({
  state,
  plan,
  onUpgrade,
  onAwsSetup
}: {
  state: TAgentVaultSessionLogSettingsState;
  plan: TSessionLogPlan;
  onUpgrade: (type: AgentVaultSessionLogStorageType) => void;
  onAwsSetup: (target: AwsSetupTarget) => void;
}) => {
  const { orgId, projectId } = useProjectScope();
  const adapter = useV4Adapter("agentVaultSettings");
  const updateSettings = adapter.useUpdateSessionLogSettings(orgId, projectId);
  const { fetch: fetchReadCheck } = adapter.useSessionLogReadCheckActions(orgId, projectId);
  const { permission } = useProjectPermission(projectId);
  const canEditSettings = permission.can(
    ProjectPermissionActions.Edit,
    ProjectPermissionSub.Settings
  );
  const canConnectAppConnections = permission.can(
    ProjectPermissionAppConnectionActions.Connect,
    ProjectPermissionSub.AppConnections
  );
  // Each connection read waits for the permission its API checks.
  const { data: connections, isPending: isLoadingConnections } = adapter.useAvailableConnections(
    AppConnection.AWS,
    projectId,
    { enabled: canConnectAppConnections }
  );
  const { data: projectConnections = [] } = adapter.useProjectConnections(projectId, {
    enabled: permission.can(
      ProjectPermissionAppConnectionActions.Read,
      ProjectPermissionSub.AppConnections
    )
  });
  const { canEdit } = useConnectionPermissions();

  const { settings } = state;
  const isDefaultStorageConfigured = state.defaultStorage.configured;
  const retentionDays = getAgentVaultSessionLogRetentionDays(plan);
  const isOnPlan = (type: AgentVaultSessionLogStorageType) =>
    isAgentVaultSessionLogStorageOnPlan(type, plan);
  const savedExternal = externalOf(settings);
  // Without the plan and with nothing saved, the bucket fields could never be saved, so they aren't shown.
  const isExternalUsable =
    isOnPlan(AgentVaultSessionLogStorageType.External) || Boolean(savedExternal);
  const isDefaultUsable =
    isDefaultStorageConfigured && isOnPlan(AgentVaultSessionLogStorageType.Default);
  // The saved bucket stays visible after the plan lapses, but only turning off or switching is allowed.
  const isExternalReadOnly =
    Boolean(savedExternal) && !isOnPlan(AgentVaultSessionLogStorageType.External);
  const canTurnOn = canTurnOnAgentVaultSessionLogs(isDefaultStorageConfigured, plan);
  const isRecording = Boolean(settings?.enabled && isOnPlan(settings.storage.type));

  const initial = initialValues(state, isRecording, isDefaultUsable);
  const [draft, setDraft] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  const [confirmOff, setConfirmOff] = useState<((confirmed: boolean) => void) | null>(null);
  const [editingCredentials, setEditingCredentials] = useState(false);
  const [managingConnections, setManagingConnections] = useState(false);

  useEffect(() => {
    setDraft(initialValues(state, isRecording, isDefaultUsable));
    setSubmitted(false);
  }, [state, isRecording, isDefaultUsable]);

  const set = (patch: Partial<TSessionLogFormValues>) => setDraft({ ...draft, ...patch });
  const dirty = !isSameValues(draft, initial);
  const issues = buildSessionLogSchema(settings, isExternalUsable)
    .safeParse(draft)
    .error?.flatten().fieldErrors;
  const shown = submitted ? issues : undefined;

  const isExternal = draft.storageType === AgentVaultSessionLogStorageType.External;
  const typedBucket = draft.bucket.trim();
  const isBucketChange =
    isExternal &&
    Boolean(savedExternal) &&
    S3_BUCKET_NAME.test(typedBucket) &&
    typedBucket !== savedExternal?.bucket;
  const isPrefixOnlyChange =
    isExternal &&
    Boolean(savedExternal) &&
    !isBucketChange &&
    draft.keyPrefix.trim() !== (savedExternal?.keyPrefix ?? "");
  const isSwitchingStorage = isRecording && draft.storageType !== settings?.storage.type;

  const editableConnection = projectConnections.find(
    ({ id }) => id === savedExternal?.appConnectionId
  );
  const canEditConnection = editableConnection ? canEdit(editableConnection.id) : false;

  const create = useConnectionCreateAction(projectId, {
    app: isExternalReadOnly ? undefined : AppConnection.AWS,
    onCreated: (connection) => set({ appConnectionId: connection.id })
  });
  const pickable = [
    ...(connections ?? []),
    ...create.created.filter((entry) => !connections?.some(({ id }) => id === entry.id))
  ];

  const storageOptions = [
    {
      value: AgentVaultSessionLogStorageType.Default,
      label: "默认存储",
      disabled: !isDefaultStorageConfigured,
      description: isDefaultStorageConfigured
        ? `${isOnPlan(AgentVaultSessionLogStorageType.Default) ? "" : "Needs an upgrade. "}保留 ${retentionDays} 天，无需任何设置。`
        : "此实例尚未配置。请联系您的服务器管理员。"
    },
    {
      value: AgentVaultSessionLogStorageType.External,
      label: "外部存储",
      description: `${isOnPlan(AgentVaultSessionLogStorageType.External) ? "" : "Needs an upgrade. "}使用您自己的 S3 存储桶。您可以按需长期保留日志。`
    }
  ];
  const storageValue =
    isOnPlan(draft.storageType) ||
    (settings?.enabled && settings.storage.type === draft.storageType)
      ? draft.storageType
      : "";

  const save = async (request: TUpdateAgentVaultSessionLogSettingsDTO) => {
    const result = await updateSettings.mutateAsync(request);
    saved("Session log settings saved");
    const next = result.settings;
    // Saving with session logs on already proved Infisical can write, so the setup dialog only opens for a
    // step the read check finds missing.
    if (!next?.enabled || next.storage.type !== AgentVaultSessionLogStorageType.External) return;
    const { bucket, keyPrefix } = next.storage;
    fetchReadCheck().then((readCheck) => {
      if (readCheck?.status === "cors-missing" || readCheck?.status === "access-denied")
        onAwsSetup({ bucket, keyPrefix });
    });
  };

  // Turning off forgets the storage, and an external bucket is easy to lose track of, so that one is confirmed.
  const confirmTurnOff = () =>
    savedExternal
      ? new Promise<boolean>((resolve) => {
          setConfirmOff(() => resolve);
        })
      : Promise.resolve(true);

  const turnOff = async () => {
    if (!(await confirmTurnOff())) return;
    try {
      await save({ enabled: false });
    } catch (error) {
      failed("Couldn't turn off session logs", error);
    }
  };

  const onSave = async () => {
    setSubmitted(true);
    if (issues) throw new Error("Fix the highlighted fields, then save again.");
    if (!draft.enabled) {
      if (!(await confirmTurnOff())) throw new Error("Not saved. Session logs are still on.");
      await save({ enabled: false });
      return;
    }
    if (needsSessionLogUpgrade(draft, settings, isOnPlan)) {
      onUpgrade(draft.storageType);
      throw new Error("Not saved. Your plan doesn't include this storage.");
    }
    await save({ enabled: true, storage: toStorage(draft) });
  };

  const answerConfirmOff = (confirmed: boolean) => {
    confirmOff?.(confirmed);
    setConfirmOff(null);
  };

  const canReadAppConnections = permission.can(
    ProjectPermissionAppConnectionActions.Read,
    ProjectPermissionSub.AppConnections
  );
  const hasConnectionMenu =
    Boolean(savedExternal?.appConnectionId) ||
    (canReadAppConnections && projectConnections.length > 0);

  return (
    <>
      <SessionLogAlerts
        state={state}
        plan={plan}
        onUpgrade={onUpgrade}
        onAwsSetup={onAwsSetup}
        onTurnOff={canEditSettings ? turnOff : undefined}
      />
      <SettingsCard
        title={
          <>
            会话日志 <DocumentationLink href={SESSION_LOGS_DOCS} subject="session logs" />
          </>
        }
        action={
          hasConnectionMenu && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" icon="more" iconOnly>
                  会话日志选项
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {savedExternal?.appConnectionId && (
                  <DropdownMenuItem
                    disabledReason={
                      canEditConnection
                        ? undefined
                        : "Session logs use an organization connection. Edit its credentials in Integrations."
                    }
                    onSelect={() => setEditingCredentials(true)}
                  >
                    <Icon name="key" />
                    编辑 AWS 凭据
                  </DropdownMenuItem>
                )}
                {canReadAppConnections && (
                  <DropdownMenuItem onSelect={() => setManagingConnections(true)}>
                    <Icon name="link" />
                    管理连接
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )
        }
        dirty={dirty}
        locked={
          canEditSettings ? undefined : "You don't have permission to change session log settings"
        }
        onDiscard={() => {
          setDraft(initial);
          setSubmitted(false);
        }}
        onSave={onSave}
      >
        <FieldGroup>
          <Switch
            layout="row"
            label="记录会话日志"
            description="加密记录您的 Agent 通过代理发出的每一条请求。"
            checked={draft.enabled}
            onCheckedChange={(checked) => {
              if (checked && !canTurnOn) {
                onUpgrade(
                  isDefaultStorageConfigured
                    ? AgentVaultSessionLogStorageType.Default
                    : AgentVaultSessionLogStorageType.External
                );
                return;
              }
              set({ enabled: checked });
            }}
          />
          {draft.enabled && (
            <>
              <Field label="存储">
                <Select
                  aria-label="存储"
                  placeholder="选择会话日志存储位置"
                  options={storageOptions}
                  value={storageValue}
                  onChange={(value) => {
                    const type = value as AgentVaultSessionLogStorageType;
                    if (!isOnPlan(type)) {
                      onUpgrade(type);
                      return;
                    }
                    set({ storageType: type });
                  }}
                />
              </Field>
              {isExternal && isExternalUsable && (
                <>
                  <Field
                    label="AWS 连接"
                    description="其凭据用于写入记录，并在您打开会话日志时读回这些记录。"
                    error={shown?.appConnectionId?.[0]}
                  >
                    <ConnectionCombobox
                      label="AWS 连接"
                      placeholder="选择连接"
                      connections={pickable}
                      app={AppConnection.AWS}
                      value={
                        pickable.some(({ id }) => id === draft.appConnectionId)
                          ? draft.appConnectionId
                          : ""
                      }
                      loading={canConnectAppConnections && isLoadingConnections}
                      invalid={Boolean(shown?.appConnectionId)}
                      disabled={isExternalReadOnly}
                      footer={create.footer}
                      onChange={(value) => set({ appConnectionId: value })}
                    />
                  </Field>
                  {create.sheet}
                  <Field label="区域" error={shown?.region?.[0]}>
                    <RegionCombobox
                      label="区域"
                      placeholder="选择区域"
                      value={draft.region}
                      invalid={Boolean(shown?.region)}
                      disabled={isExternalReadOnly}
                      onChange={(value) => set({ region: value })}
                    />
                  </Field>
                  <Field label="存储桶" error={shown?.bucket?.[0]}>
                    <Input
                      mono
                      value={draft.bucket}
                      placeholder="acme-agent-vault-session-logs"
                      autoComplete="off"
                      invalid={Boolean(shown?.bucket)}
                      disabled={isExternalReadOnly}
                      onChange={(event) => set({ bucket: event.target.value })}
                    />
                  </Field>
                  <Field
                    label="密钥前缀"
                    optional
                    description="会话日志将写入此前缀下。"
                    error={shown?.keyPrefix?.[0]}
                  >
                    <Input
                      mono
                      value={draft.keyPrefix}
                      autoComplete="off"
                      invalid={Boolean(shown?.keyPrefix)}
                      disabled={isExternalReadOnly}
                      onChange={(event) => set({ keyPrefix: event.target.value })}
                    />
                  </Field>
                  <Inline>
                    <Button
                      type="button"
                      variant="link"
                      onClick={() =>
                        onAwsSetup({
                          bucket: draft.bucket.trim(),
                          keyPrefix: draft.keyPrefix.trim(),
                          unsaved: true
                        })
                      }
                    >
                      查看 AWS 设置
                    </Button>
                  </Inline>
                </>
              )}
              {isSwitchingStorage && (
                <Alert tone="warn" title="切换后将不会显示旧日志">
                  {settings?.storage.type === AgentVaultSessionLogStorageType.Default
                    ? `默认存储中的日志保留 ${retentionDays} 天。`
                    : "存储桶中的日志会保留在存储桶中。"}
                </Alert>
              )}
              {!isSwitchingStorage && isBucketChange && (
                <Alert
                  tone="warn"
                  title="旧日志保留在当前存储桶中"
                  actions={
                    canEditConnection && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setEditingCredentials(true)}
                      >
                        编辑 AWS 凭据
                      </Button>
                    )
                  }
                >
                  所有已录制的内容都将保留在 <Code>{savedExternal?.bucket ?? ""}</Code>{" "}
                  且在您切换回该存储桶之前不会在 Infisical 中显示。如需轮换凭据，请更新 AWS 连接，而非移动存储桶。
                </Alert>
              )}
              {!isSwitchingStorage && isPrefixOnlyChange && (
                <Alert tone="info" title="旧日志将不会显示">
                  如果改回当前前缀，其下写入的日志会重新显示。
                </Alert>
              )}
            </>
          )}
        </FieldGroup>
      </SettingsCard>

      <AlertDialog
        open={Boolean(confirmOff)}
        onOpenChange={(open) => !open && answerConfirmOff(false)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>关闭会话日志？</AlertDialogTitle>
            <AlertDialogDescription>
              关闭后将清除 <Code>{savedExternal?.bucket ?? ""}</Code>。如需再次查看其日志，请设置相同的存储桶和前缀。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                answerConfirmOff(true);
              }}
            >
              关闭
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {editingCredentials && editableConnection && (
        <EditCredentialsDialog
          connection={editableConnection}
          onClose={() => setEditingCredentials(false)}
        />
      )}
      {canReadAppConnections && (
        <SessionLogConnectionsSheet
          open={managingConnections}
          onOpenChange={setManagingConnections}
          inUseId={savedExternal?.appConnectionId ?? null}
        />
      )}
    </>
  );
};

export const SessionLogsTab = () => {
  const { orgId, projectId } = useProjectScope();
  const adapter = useV4Adapter("agentVaultSettings");
  const { data: state } = adapter.useSessionLogSettings(orgId, projectId);
  const { data: plan } = adapter.useSessionLogPlan(orgId);
  const [upgradeFor, setUpgradeFor] = useState<AgentVaultSessionLogStorageType | null>(null);
  const [awsSetup, setAwsSetup] = useState<AwsSetupTarget | null>(null);
  if (!state || !plan) return <SettingsCard title="会话日志" loading onSave={noop} />;
  return (
    <Stack gap={24}>
      <SessionLogSettingsCard
        state={state}
        plan={plan}
        onUpgrade={setUpgradeFor}
        onAwsSetup={setAwsSetup}
      />
      <AwsSetupDialog
        open={Boolean(awsSetup)}
        onOpenChange={(open) => !open && setAwsSetup(null)}
        bucket={awsSetup?.bucket ?? null}
        keyPrefix={awsSetup?.keyPrefix ?? null}
        unsaved={awsSetup?.unsaved}
      />
      <UpgradeDialog storageType={upgradeFor} onClose={() => setUpgradeFor(null)} />
    </Stack>
  );
};
