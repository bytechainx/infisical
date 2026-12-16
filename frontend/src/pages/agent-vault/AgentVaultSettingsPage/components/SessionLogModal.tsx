import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CloudIcon, TriangleAlertIcon } from "lucide-react";

import { AgentVaultSessionLogUpgradeModal } from "@app/components/agent-vault/AgentVaultSessionLogUpgradeModal";
import { AppConnectionOptionContent } from "@app/components/app-connections";
import { createNotification } from "@app/components/notifications";
import { AwsRegionSelect } from "@app/components/secret-syncs/forms/SecretSyncDestinationFields/shared";
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Badge,
  Button,
  Combobox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DiscardChangesAlertDialog,
  DocumentationLinkBadge,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
  Input,
  Label,
  ProviderIcon,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Toggle
} from "@app/components/v3";
import {
  ProjectPermissionSub,
  useProject,
  useProjectPermission,
  useSubscription
} from "@app/context";
import { ProjectPermissionAppConnectionActions } from "@app/context/ProjectPermissionContext/types";
import {
  canTurnOnAgentVaultSessionLogs,
  getAgentVaultSessionLogRetentionDays,
  isAgentVaultSessionLogBlockedByPlan,
  isAgentVaultSessionLogStorageOnPlan
} from "@app/helpers/agentVaultSessionLogs";
import { APP_CONNECTION_MAP, AWS_REGIONS } from "@app/helpers/appConnections";
import { useDiscardChangesGuard, usePopUp } from "@app/hooks";
import {
  useGetAgentVaultSessionLogSettings,
  useUpdateAgentVaultSessionLogSettings
} from "@app/hooks/api/agentVault";
import { AgentVaultSessionLogStorageType } from "@app/hooks/api/agentVault/enums";
import {
  TAgentVaultSessionLogSettings,
  TUpdateAgentVaultSessionLogSettingsDTO
} from "@app/hooks/api/agentVault/types";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import { useListAvailableAppConnections } from "@app/hooks/api/appConnections/queries";
import { AddAppConnectionModal } from "@app/pages/organization/AppConnections/AppConnectionsPage/components";

import { AgentVaultDocsUrls } from "../../agent-vault-docs-urls";
import { AwsSetupDialog } from "./AwsSetupDialog";
import {
  buildSessionLogSchema,
  needsSessionLogUpgrade,
  S3_BUCKET_NAME,
  toStorage,
  TSessionLogFormValues
} from "./SessionLogModal.utils";

const CREATE_CONNECTION = "_create";

const AWS_CONNECTION = APP_CONNECTION_MAP[AppConnection.AWS];

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onSaved: (settings: TAgentVaultSessionLogSettings | null) => void;
  onEditCredentials?: () => void;
};

export const SessionLogModal = ({ isOpen, onOpenChange, onSaved, onEditCredentials }: Props) => {
  const { currentProject, projectId } = useProject();
  const { permission } = useProjectPermission();
  const { subscription } = useSubscription();
  const { data: state } = useGetAgentVaultSessionLogSettings(projectId);
  const settings = state?.settings ?? null;
  const isDefaultStorageConfigured = Boolean(state?.defaultStorage.configured);
  const { data: connections, isPending: isLoadingConnections } = useListAvailableAppConnections(
    AppConnection.AWS,
    currentProject.id
  );
  const updateConfig = useUpdateAgentVaultSessionLogSettings(projectId);
  const { popUp, handlePopUpOpen, handlePopUpToggle } = usePopUp([
    "addConnection",
    "awsSetup"
  ] as const);
  const [upgradeFor, setUpgradeFor] = useState<AgentVaultSessionLogStorageType | null>(null);
  const [isConfirmOffOpen, setIsConfirmOffOpen] = useState(false);

  const retentionDays = getAgentVaultSessionLogRetentionDays(subscription);
  const isOnPlan = (type: AgentVaultSessionLogStorageType) =>
    isAgentVaultSessionLogStorageOnPlan(type, subscription);
  const savedExternal =
    settings?.storage.type === AgentVaultSessionLogStorageType.External ? settings.storage : null;
  // Without the plan and with nothing saved, the bucket fields could never be saved, so they aren't shown.
  const isExternalUsable =
    isOnPlan(AgentVaultSessionLogStorageType.External) || Boolean(savedExternal);
  const isDefaultUsable =
    isDefaultStorageConfigured && isOnPlan(AgentVaultSessionLogStorageType.Default);

  const {
    control,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { isSubmitting, isDirty }
  } = useForm<TSessionLogFormValues>({
    resolver: zodResolver(buildSessionLogSchema(settings, isExternalUsable))
  });

  const { confirmDiscard, isDiscardDialogOpen, requestDiscard, setIsDiscardDialogOpen } =
    useDiscardChangesGuard({ isDirty, onDiscard: () => onOpenChange(false) });

  useEffect(() => {
    if (!isOpen || !state) return;

    const saved = state.settings;
    const external =
      saved?.storage.type === AgentVaultSessionLogStorageType.External ? saved.storage : null;
    // While on, the dialog opens on the storage in use, even one the plan leaves out, so it matches the card and the
    // plan warning. An off row holds default storage without anyone picking it, so off starts on what the plan allows.
    const unchosenStorageType = isDefaultUsable
      ? AgentVaultSessionLogStorageType.Default
      : AgentVaultSessionLogStorageType.External;
    reset({
      enabled: saved?.enabled ?? false,
      storageType: saved?.enabled ? saved.storage.type : unchosenStorageType,
      appConnectionId: external?.appConnectionId ?? "",
      bucket: external?.bucket ?? "",
      region: external?.region ?? AWS_REGIONS[0].slug,
      keyPrefix: external?.keyPrefix ?? ""
    });
  }, [isOpen, state, reset, isDefaultUsable]);

  const bucket = watch("bucket") ?? "";
  const keyPrefix = watch("keyPrefix") ?? "";
  const storageType = watch("storageType");
  const isEnabled = watch("enabled");
  const isExternal = storageType === AgentVaultSessionLogStorageType.External;

  // The saved bucket stays visible after the plan lapses, but only turning off or switching is allowed.
  const isExternalReadOnly =
    Boolean(savedExternal) && !isOnPlan(AgentVaultSessionLogStorageType.External);
  const isBlockedByPlan = isAgentVaultSessionLogBlockedByPlan(settings, subscription);
  const canTurnOn = canTurnOnAgentVaultSessionLogs(isDefaultStorageConfigured, subscription);

  const canCreateConnection = permission.can(
    ProjectPermissionAppConnectionActions.Create,
    ProjectPermissionSub.AppConnections
  );

  const connectionOptions = [
    ...(canCreateConnection && !isExternalReadOnly
      ? [{ id: CREATE_CONNECTION, name: "Create New Connection" }]
      : []),
    ...(connections ?? [])
  ];

  const typedBucket = bucket.trim();
  const isBucketChange =
    isExternal &&
    Boolean(savedExternal) &&
    S3_BUCKET_NAME.test(typedBucket) &&
    typedBucket !== savedExternal?.bucket;
  const isPrefixOnlyChange =
    isExternal &&
    Boolean(savedExternal) &&
    !isBucketChange &&
    keyPrefix.trim() !== (savedExternal?.keyPrefix ?? "");
  const isRecording = Boolean(settings?.enabled && isOnPlan(settings.storage.type));
  const isSwitchingStorage = isRecording && storageType !== settings?.storage.type;

  const saveSettings = async (request: TUpdateAgentVaultSessionLogSettingsDTO) => {
    try {
      const result = await updateConfig.mutateAsync(request);
      createNotification({ text: "会话日志设置已保存", type: "success" });
      setIsConfirmOffOpen(false);
      onOpenChange(false);
      onSaved(result.settings);
    } catch {
      // MutationCache.onError already reports the failure.
    }
  };

  const onSubmit = async (values: TSessionLogFormValues) => {
    // Turning off forgets the storage, and an external bucket is easy to lose track of, so that one is confirmed.
    if (!values.enabled) {
      if (savedExternal) {
        setIsConfirmOffOpen(true);
        return;
      }
      await saveSettings({ enabled: false });
      return;
    }

    if (needsSessionLogUpgrade(values, settings, isOnPlan)) {
      setUpgradeFor(values.storageType);
      return;
    }
    await saveSettings({ enabled: true, storage: toStorage(values) });
  };

  // Both are always listed so they can be found. Default storage the instance hasn't set up can't be picked; one the
  // plan leaves out opens the upgrade instead.
  const storageOptions = [
    {
      type: AgentVaultSessionLogStorageType.Default,
      title: "默认存储",
      icon: <CloudIcon />,
      isUnavailable: !isDefaultStorageConfigured,
      description: isDefaultStorageConfigured
        ? `保留 ${retentionDays} 天。无需配置。`
        : "此实例尚未配置。请联系您的服务器管理员。"
    },
    {
      type: AgentVaultSessionLogStorageType.External,
      title: "外部存储",
      icon: (
        <ProviderIcon
          alt={`${AWS_CONNECTION.name} 连接`}
          icon={AWS_CONNECTION.image}
          className="w-4"
        />
      ),
      isUnavailable: false,
      description: "您自己的 S3 存储桶。您可以按需保留日志任意时长。"
    }
  ];

  return (
    <Dialog open={isOpen} onOpenChange={(open) => (open ? onOpenChange(true) : requestDiscard())}>
      <DialogContent className="max-w-xl">
        <form onSubmit={handleSubmit(onSubmit)} className="flex min-h-0 flex-col gap-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              会话日志
              <DocumentationLinkBadge href={AgentVaultDocsUrls.sessionLogs} />
            </DialogTitle>
            <DialogDescription>选择记录代理操作的位置。</DialogDescription>
          </DialogHeader>

          {isBlockedByPlan &&
            settings?.storage.type === AgentVaultSessionLogStorageType.Default && (
              <Alert variant="warning">
                <TriangleAlertIcon />
                <AlertDescription>
                  <p>
                    您当前的方案不包含默认存储，因此不会记录会话日志。请升级方案以记录和查看日志。您可以关闭会话日志
                    {isOnPlan(AgentVaultSessionLogStorageType.External)
                      ? "，或切换为外部存储。"
                      : "."}
                  </p>
                  <AlertAction>
                    <Button
                      variant="outline"
                      size="sm"
                      type="button"
                      onClick={() => setUpgradeFor(AgentVaultSessionLogStorageType.Default)}
                    >
                      升级
                    </Button>
                  </AlertAction>
                </AlertDescription>
              </Alert>
            )}
          {isBlockedByPlan && savedExternal && (
            <Alert variant="warning">
              <TriangleAlertIcon />
              <AlertDescription>
                <p>
                  您当前的方案不再包含外部存储。请升级方案以查看已记录的日志并继续记录。已记录的日志仍保留在您的存储桶中。您可以关闭会话日志
                  {isDefaultUsable ? "，或切换为默认存储。" : "."}
                </p>
                <AlertAction>
                  <Button
                    variant="outline"
                    size="sm"
                    type="button"
                    onClick={() => setUpgradeFor(AgentVaultSessionLogStorageType.External)}
                  >
                    升级
                  </Button>
                </AlertAction>
              </AlertDescription>
            </Alert>
          )}

          <FieldGroup>
            <FieldSet>
              <Controller
                control={control}
                name="enabled"
                render={({ field }) => (
                  <Field orientation="horizontal">
                    <FieldContent>
                      <Label htmlFor="agent-vault-session-log-enabled">启用</Label>
                      <FieldDescription>记录您的 Agent 发出的每一条请求。</FieldDescription>
                    </FieldContent>
                    <Toggle
                      id="agent-vault-session-log-enabled"
                      variant="av"
                      checked={field.value ?? false}
                      onCheckedChange={(checked) => {
                        if (checked && !canTurnOn) {
                          setUpgradeFor(
                            isDefaultStorageConfigured
                              ? AgentVaultSessionLogStorageType.Default
                              : AgentVaultSessionLogStorageType.External
                          );
                          return;
                        }
                        field.onChange(checked);
                      }}
                    />
                  </Field>
                )}
              />
            </FieldSet>

            {isEnabled && (
              <FieldSet>
                <Controller
                  control={control}
                  name="storageType"
                  render={({ field }) => (
                    <Field>
                      <FieldLabel htmlFor="agent-vault-session-log-storage">存储</FieldLabel>
                      <Select
                        value={
                          isOnPlan(field.value) ||
                          (settings?.enabled && settings.storage.type === field.value)
                            ? field.value
                            : ""
                        }
                        onValueChange={(value) => {
                          const type = value as AgentVaultSessionLogStorageType;
                          if (!isOnPlan(type)) {
                            setUpgradeFor(type);
                            return;
                          }
                          field.onChange(type);
                        }}
                      >
                        <SelectTrigger id="agent-vault-session-log-storage" className="w-full">
                          <SelectValue placeholder="选择会话日志存储位置" />
                        </SelectTrigger>
                        <SelectContent position="popper">
                          {storageOptions.map((option) => (
                            <SelectItem
                              key={option.type}
                              value={option.type}
                              disabled={option.isUnavailable}
                              description={<span className="pl-6">{option.description}</span>}
                            >
                              <span className="flex items-center gap-2">
                                {option.icon}
                                {option.title}
                                {!option.isUnavailable && !isOnPlan(option.type) && (
                                  <Badge variant="av">升级</Badge>
                                )}
                              </span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                  )}
                />

                {isExternal && isExternalUsable && (
                  <>
                    <Controller
                      control={control}
                      name="appConnectionId"
                      render={({ field, fieldState }) => (
                        <Field>
                          <div className="flex items-center justify-between gap-2">
                            <FieldLabel>AWS 连接</FieldLabel>
                            <Button
                              variant="link"
                              size="xs"
                              type="button"
                              onClick={() => handlePopUpOpen("awsSetup")}
                            >
                              查看 AWS 设置
                            </Button>
                          </div>
                          <FieldContent>
                            <Combobox
                              value={connectionOptions.find((option) => option.id === field.value)}
                              isClearable={false}
                              onValueChange={(option) => {
                                if (option.id === CREATE_CONNECTION) {
                                  handlePopUpOpen("addConnection");
                                  return;
                                }
                                field.onChange(option.id);
                              }}
                              isLoading={isLoadingConnections}
                              isError={Boolean(fieldState.error)}
                              isDisabled={isExternalReadOnly}
                              options={connectionOptions}
                              placeholder="选择一个连接..."
                              getOptionLabel={(option) => option.name}
                              getOptionValue={(option) => option.id}
                              renderOption={(option) => (
                                <span className="flex min-w-0 items-center gap-2">
                                  {option.id !== CREATE_CONNECTION && (
                                    <ProviderIcon
                                      alt={`${AWS_CONNECTION.name} 连接`}
                                      icon={AWS_CONNECTION.image}
                                      className="w-4 shrink-0"
                                    />
                                  )}
                                  <span className="min-w-0 flex-1">
                                    <AppConnectionOptionContent
                                      data={option}
                                      isOnlyOption={
                                        option.id === CREATE_CONNECTION &&
                                        connectionOptions.length === 1
                                      }
                                    />
                                  </span>
                                </span>
                              )}
                              renderValue={(option) => (
                                <span className="flex min-w-0 items-center gap-2">
                                  <ProviderIcon
                                    alt={`${AWS_CONNECTION.name} 连接`}
                                    icon={AWS_CONNECTION.image}
                                    className="w-4 shrink-0"
                                  />
                                  <span className="truncate">{option.name}</span>
                                </span>
                              )}
                              modal
                            />
                            <FieldDescription>
                              其凭据用于写入记录，并在您打开会话日志时读回这些记录。
                            </FieldDescription>
                            <FieldError>{fieldState.error?.message}</FieldError>
                          </FieldContent>
                        </Field>
                      )}
                    />

                    <Controller
                      control={control}
                      name="region"
                      render={({ field, fieldState }) => (
                        <Field>
                          <FieldLabel
                            id="agent-vault-session-log-region-label"
                            htmlFor="agent-vault-session-log-region"
                          >
                            区域
                          </FieldLabel>
                          <FieldContent>
                            <AwsRegionSelect
                              id="agent-vault-session-log-region"
                              value={field.value}
                              onChange={field.onChange}
                              isError={Boolean(fieldState.error)}
                              isDisabled={isExternalReadOnly}
                              aria-labelledby="agent-vault-session-log-region-label"
                            />
                            <FieldError>{fieldState.error?.message}</FieldError>
                          </FieldContent>
                        </Field>
                      )}
                    />

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <Controller
                        control={control}
                        name="bucket"
                        render={({ field, fieldState }) => (
                          <Field>
                            <FieldLabel>存储桶</FieldLabel>
                            <FieldContent>
                              <Input
                                {...field}
                                placeholder="acme-agent-vault-session-logs"
                                isError={Boolean(fieldState.error)}
                                disabled={isExternalReadOnly}
                              />
                              <FieldError>{fieldState.error?.message}</FieldError>
                            </FieldContent>
                          </Field>
                        )}
                      />
                      <Controller
                        control={control}
                        name="keyPrefix"
                        render={({ field, fieldState }) => (
                          <Field>
                            <FieldLabel>
                              密钥前缀 <span className="text-muted">（可选）</span>
                            </FieldLabel>
                            <FieldContent>
                              <Input
                                {...field}
                                placeholder="agent-vault"
                                isError={Boolean(fieldState.error)}
                                disabled={isExternalReadOnly}
                              />
                              <FieldDescription>
                                会话日志将写入此前缀下。
                              </FieldDescription>
                              <FieldError>{fieldState.error?.message}</FieldError>
                            </FieldContent>
                          </Field>
                        )}
                      />
                    </div>
                  </>
                )}

                {isSwitchingStorage && (
                  <Alert variant="warning">
                    <TriangleAlertIcon />
                    <AlertDescription>
                      {settings?.storage.type === AgentVaultSessionLogStorageType.Default
                        ? `切换后将不再显示默认存储中的日志，且这些日志仍保留 ${retentionDays} 天。`
                        : "切换后不会显示存储桶中的日志，但它们仍会保留在存储桶中。"}
                    </AlertDescription>
                  </Alert>
                )}

                {!isSwitchingStorage && isBucketChange && (
                  <Alert variant="warning">
                    <AlertDescription>
                      <p>
                        所有已录制的内容都将保留在{" "}
                        <span className="font-mono">{savedExternal?.bucket}</span> 且在您切换回该存储桶之前不会在 Infisical 中显示。如需轮换凭据，请更新 AWS 连接，而非移动存储桶。
                      </p>
                      {onEditCredentials && (
                        <AlertAction>
                          <Button
                            variant="outline"
                            size="sm"
                            type="button"
                            onClick={onEditCredentials}
                          >
                            编辑 AWS 凭据
                          </Button>
                        </AlertAction>
                      )}
                    </AlertDescription>
                  </Alert>
                )}

                {!isSwitchingStorage && isPrefixOnlyChange && (
                  <Alert variant="info">
                    <AlertDescription>
                      在改回前缀之前，旧日志将不会显示。
                    </AlertDescription>
                  </Alert>
                )}
              </FieldSet>
            )}
          </FieldGroup>

          <DialogFooter>
            <Button variant="ghost" type="button" onClick={() => requestDiscard()}>
              取消
            </Button>
            <Button type="submit" variant="av" isPending={isSubmitting} isDisabled={isSubmitting}>
              保存
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>

      <AddAppConnectionModal
        isOpen={popUp.addConnection.isOpen}
        onOpenChange={(isModalOpen) => handlePopUpToggle("addConnection", isModalOpen)}
        projectType={currentProject.type}
        projectId={currentProject.id}
        app={AppConnection.AWS}
        onComplete={(connection) => {
          if (connection) {
            setValue("appConnectionId", connection.id, { shouldValidate: true, shouldDirty: true });
          }
        }}
      />

      <AwsSetupDialog
        isOpen={popUp.awsSetup.isOpen}
        onOpenChange={(isSetupOpen) => handlePopUpToggle("awsSetup", isSetupOpen)}
        bucket={bucket.trim()}
        keyPrefix={keyPrefix.trim()}
        isUnsaved
      />

      <AgentVaultSessionLogUpgradeModal
        isOpen={upgradeFor !== null}
        onOpenChange={(open) => !open && setUpgradeFor(null)}
        storageType={upgradeFor ?? undefined}
      />

      <AlertDialog
        open={isConfirmOffOpen}
        onOpenChange={(open) => !updateConfig.isPending && setIsConfirmOffOpen(open)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>关闭会话日志？</AlertDialogTitle>
            <AlertDialogDescription>
              关闭后将清除 <span className="font-mono">{savedExternal?.bucket}</span>。如需再次查看其日志，请设置相同的存储桶和前缀。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel isDisabled={updateConfig.isPending}>取消</AlertDialogCancel>
            <AlertDialogAction
              isPending={updateConfig.isPending}
              onClick={(event) => {
                event.preventDefault();
                saveSettings({ enabled: false }).catch(() => undefined);
              }}
            >
              关闭
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <DiscardChangesAlertDialog
        open={isDiscardDialogOpen}
        onOpenChange={setIsDiscardDialogOpen}
        onDiscard={confirmDiscard}
        title="放弃更改？"
        description="您对会话日志设置的更改将会丢失。"
      />
    </Dialog>
  );
};
