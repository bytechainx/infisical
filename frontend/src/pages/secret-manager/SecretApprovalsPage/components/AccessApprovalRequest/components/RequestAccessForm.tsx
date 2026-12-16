import { useEffect, useMemo, useState } from "react";
import {
  Controller,
  useFieldArray,
  useForm,
  UseFormReturn,
  useFormState,
  useWatch
} from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  BanIcon,
  ChevronDownIcon,
  ClockIcon,
  EyeIcon,
  FingerprintIcon,
  FolderIcon,
  HexagonIcon,
  ImportIcon,
  KeyIcon,
  KeyRoundIcon,
  type LucideIcon,
  PencilIcon,
  PlusIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  TimerIcon,
  Trash2Icon,
  TriangleAlertIcon,
  XIcon
} from "lucide-react";
import ms from "ms";
import picomatch from "picomatch";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import {
  Alert,
  AlertDescription,
  Button,
  Checkbox,
  Combobox,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DurationInput,
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  IconButton,
  Label,
  Popover,
  PopoverContent,
  PopoverTrigger,
  SheetFooter,
  TextArea,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { cn } from "@app/components/v3/utils";
import {
  ProjectPermissionActions,
  ProjectPermissionDynamicSecretActions,
  ProjectPermissionSub,
  useProject,
  useSubscription
} from "@app/context";
import {
  ProjectPermissionHoneyTokenActions,
  ProjectPermissionSecretRotationActions
} from "@app/context/ProjectPermissionContext/types";
import { useCreateAccessRequest } from "@app/hooks/api";
import { useListProjectEnvironmentsFolders } from "@app/hooks/api/secretFolders/queries";
import { TAccessApprovalPolicy } from "@app/hooks/api/types";
import { normalizeFolderPath } from "@app/pages/secret-manager/OverviewPage/components/FolderAccessSheet/folder-access.utils";

import {
  ENTIRE_SCOPE_PATH,
  getAccessDurationLabel,
  isGlobPath,
  parseAccessDurationMs,
  resolveAccessPolicyForPath
} from "../AccessApprovalRequest.utils";
import { AccessRequestPathInput } from "./AccessRequestPathInput";
import { AccessRequestScope } from "./AccessRequestScope";

const INVALID_DURATION_MESSAGE = "Enter a duration greater than 0.";
const NOTE_REQUIRED_MESSAGE = "Add a justification explaining why you need access";

const policyMaxDurationMessage = (maxTimePeriod: string) =>
  `Requested access duration is limited to ${maxTimePeriod} by policy`;

type TResourceAction = {
  value: string;
  label: string;
  description: string;
  Icon: LucideIcon;
};

type TResourceConfig = {
  subject: ProjectPermissionSub;
  label: string;
  Icon: LucideIcon;
  // Tailwind extracts classes statically, so every tint must be a full literal string
  iconTileClassName: string;
  actions: TResourceAction[];
};

const RESOURCE_CONFIGS: TResourceConfig[] = [
  {
    subject: ProjectPermissionSub.Secrets,
    label: "密钥",
    Icon: KeyIcon,
    iconTileClassName: "border-accent/10 bg-accent/15 text-accent",
    actions: [
      {
        value: ProjectPermissionActions.Read,
        label: "查看",
        description: "读取密钥值",
        Icon: EyeIcon
      },
      {
        value: ProjectPermissionActions.Create,
        label: "创建",
        description: "创建新密钥",
        Icon: PlusIcon
      },
      {
        value: ProjectPermissionActions.Edit,
        label: "修改",
        description: "更新现有密钥",
        Icon: PencilIcon
      },
      {
        value: ProjectPermissionActions.Delete,
        label: "删除",
        description: "删除现有密钥",
        Icon: Trash2Icon
      }
    ]
  },
  {
    subject: ProjectPermissionSub.SecretFolders,
    label: "文件夹",
    Icon: FolderIcon,
    iconTileClassName: "border-folder/10 bg-folder/15 text-folder",
    actions: [
      {
        value: ProjectPermissionActions.Create,
        label: "创建",
        description: "创建新文件夹以整理密钥",
        Icon: PlusIcon
      },
      {
        value: ProjectPermissionActions.Edit,
        label: "修改",
        description: "重命名或修改文件夹属性",
        Icon: PencilIcon
      },
      {
        value: ProjectPermissionActions.Delete,
        label: "删除",
        description: "删除文件夹及其内容",
        Icon: Trash2Icon
      }
    ]
  },
  {
    subject: ProjectPermissionSub.DynamicSecrets,
    label: "动态密钥",
    Icon: FingerprintIcon,
    iconTileClassName: "border-dynamic-secret/10 bg-dynamic-secret/15 text-dynamic-secret",
    actions: [
      {
        value: ProjectPermissionDynamicSecretActions.ReadRootCredential,
        label: "查看",
        description: "查看用于生成动态密钥的根凭据",
        Icon: EyeIcon
      },
      {
        value: ProjectPermissionDynamicSecretActions.CreateRootCredential,
        label: "创建",
        description: "为动态密钥配置新的根凭据",
        Icon: PlusIcon
      },
      {
        value: ProjectPermissionDynamicSecretActions.EditRootCredential,
        label: "修改",
        description: "更新现有根凭据配置",
        Icon: PencilIcon
      },
      {
        value: ProjectPermissionDynamicSecretActions.DeleteRootCredential,
        label: "删除",
        description: "删除根凭据配置",
        Icon: Trash2Icon
      },
      {
        value: ProjectPermissionDynamicSecretActions.Lease,
        label: "租约",
        description: "创建并吊销动态密钥租约",
        Icon: TimerIcon
      }
    ]
  },
  {
    subject: ProjectPermissionSub.SecretRotation,
    label: "密钥轮换",
    Icon: RefreshCwIcon,
    iconTileClassName: "border-secret-rotation/10 bg-secret-rotation/15 text-secret-rotation",
    actions: [
      {
        value: ProjectPermissionSecretRotationActions.Read,
        label: "查看",
        description: "查看密钥轮换配置",
        Icon: EyeIcon
      },
      {
        value: ProjectPermissionSecretRotationActions.ReadGeneratedCredentials,
        label: "读取凭据",
        description: "访问轮换后的凭据值",
        Icon: KeyRoundIcon
      },
      {
        value: ProjectPermissionSecretRotationActions.Create,
        label: "创建",
        description: "创建新的密钥轮换配置",
        Icon: PlusIcon
      },
      {
        value: ProjectPermissionSecretRotationActions.Edit,
        label: "修改",
        description: "更新轮换配置",
        Icon: PencilIcon
      },
      {
        value: ProjectPermissionSecretRotationActions.Delete,
        label: "删除",
        description: "删除轮换配置",
        Icon: Trash2Icon
      },
      {
        value: ProjectPermissionSecretRotationActions.RotateSecrets,
        label: "轮换",
        description: "手动触发密钥轮换",
        Icon: RefreshCwIcon
      }
    ]
  },
  {
    subject: ProjectPermissionSub.SecretImports,
    label: "密钥导入",
    Icon: ImportIcon,
    iconTileClassName: "border-import/10 bg-import/15 text-import",
    actions: [
      {
        value: ProjectPermissionActions.Read,
        label: "查看",
        description: "查看从其他项目导入的密钥",
        Icon: EyeIcon
      },
      {
        value: ProjectPermissionActions.Create,
        label: "创建",
        description: "设置新的密钥导入",
        Icon: PlusIcon
      },
      {
        value: ProjectPermissionActions.Edit,
        label: "修改",
        description: "更改导入配置",
        Icon: PencilIcon
      },
      {
        value: ProjectPermissionActions.Delete,
        label: "删除",
        description: "移除密钥导入",
        Icon: Trash2Icon
      }
    ]
  },
  {
    subject: ProjectPermissionSub.HoneyTokens,
    label: "蜜罐令牌",
    Icon: HexagonIcon,
    iconTileClassName: "border-warning/10 bg-warning/15 text-warning",
    actions: [
      {
        value: ProjectPermissionHoneyTokenActions.Read,
        label: "查看",
        description: "查看蜜罐令牌和事件",
        Icon: EyeIcon
      },
      {
        value: ProjectPermissionHoneyTokenActions.ReadCredentials,
        label: "读取凭据",
        description: "显示蜜罐令牌凭据",
        Icon: KeyRoundIcon
      },
      {
        value: ProjectPermissionHoneyTokenActions.Create,
        label: "创建",
        description: "创建蜜罐令牌",
        Icon: PlusIcon
      },
      {
        value: ProjectPermissionHoneyTokenActions.Edit,
        label: "修改",
        description: "更新蜜罐令牌元数据和映射",
        Icon: PencilIcon
      },
      {
        value: ProjectPermissionHoneyTokenActions.Reset,
        label: "重置",
        description: "重置已触发的蜜罐令牌",
        Icon: RotateCcwIcon
      },
      {
        value: ProjectPermissionHoneyTokenActions.Revoke,
        label: "撤销",
        description: "吊销蜜罐令牌和凭据",
        Icon: BanIcon
      }
    ]
  }
];

const requestAccessSchema = z.object({
  environmentSlug: z.string().min(1),
  secretPath: z.string().trim().min(1, "输入密钥路径").transform(normalizeFolderPath),
  resources: z
    .object({
      subject: z.nativeEnum(ProjectPermissionSub),
      actions: z.string().array()
    })
    .array()
    .refine((resources) => resources.some((resource) => resource.actions.length > 0), {
      message: "请至少选择一项权限"
    }),
  duration: z
    .object({
      isTemporary: z.boolean(),
      temporaryRange: z.string().optional()
    })
    .superRefine((val, ctx) => {
      if (!val.isTemporary) return;
      if (!parseAccessDurationMs(val.temporaryRange)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["temporaryRange"],
          message: INVALID_DURATION_MESSAGE
        });
      }
    }),
  note: z.string().max(255).optional()
});

type TRequestAccessForm = z.infer<typeof requestAccessSchema>;

// Watches the note here so typing in it re-renders only the button, not the whole form.
const RequestAccessSubmitButton = ({
  form,
  isNoteRequired,
  isPending
}: {
  form: UseFormReturn<TRequestAccessForm>;
  isNoteRequired: boolean;
  isPending: boolean;
}) => {
  const note = useWatch({ control: form.control, name: "note" });

  return (
    <Button
      type="submit"
      variant="project"
      isPending={isPending}
      isDisabled={isNoteRequired && !note?.trim()}
    >
      请求访问权限
    </Button>
  );
};

// Self-contained so keystrokes in the Validity input only re-render this field,
// not the whole form (resource cards, selects, note) above it.
const DurationField = ({
  form,
  matchedPolicy,
  maxDurationMs
}: {
  form: UseFormReturn<TRequestAccessForm>;
  matchedPolicy?: TAccessApprovalPolicy;
  maxDurationMs: number | null;
}) => {
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);
  const duration = useWatch({ control: form.control, name: "duration" });
  const { errors } = useFormState({ control: form.control, name: "duration" });

  const handleApplyDuration = () => {
    const rangeMs = parseAccessDurationMs(form.getValues("duration.temporaryRange"));
    if (!rangeMs) {
      form.setError(
        "duration.temporaryRange",
        { type: "custom", message: INVALID_DURATION_MESSAGE },
        { shouldFocus: true }
      );
      return;
    }
    if (maxDurationMs && matchedPolicy?.maxTimePeriod && rangeMs > maxDurationMs) {
      form.setError(
        "duration.temporaryRange",
        { type: "custom", message: policyMaxDurationMessage(matchedPolicy.maxTimePeriod) },
        { shouldFocus: true }
      );
      return;
    }
    form.clearErrors("duration.temporaryRange");
    setIsPopoverOpen(false);
  };

  const handleExpirationChange = (isTemporary: boolean) => {
    form.clearErrors("duration.temporaryRange");
    form.setValue("duration.isTemporary", isTemporary, { shouldDirty: true });
    if (!isTemporary) setIsPopoverOpen(false);
  };

  return (
    <Field>
      <FieldLabel>时长</FieldLabel>
      <Popover
        open={isPopoverOpen}
        onOpenChange={(nextOpen) => duration.isTemporary && setIsPopoverOpen(nextOpen)}
      >
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            className="w-full justify-between"
            isDisabled={!duration.isTemporary}
          >
            <span className="flex items-center gap-2">
              {duration.isTemporary && <ClockIcon className="size-3.5" />}
              {getAccessDurationLabel(duration.isTemporary, duration.temporaryRange)}
            </span>
            <ChevronDownIcon className="size-3.5" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="flex flex-col gap-4">
          <div className="text-sm text-foreground">配置定时访问</div>
          <Controller
            control={form.control}
            name="duration.temporaryRange"
            render={({ field, fieldState: { error } }) => (
              <Field>
                <FieldLabel htmlFor="temporaryRange">时长</FieldLabel>
                <DurationInput
                  id="temporaryRange"
                  value={field.value}
                  onValueChange={field.onChange}
                  isError={Boolean(error?.message)}
                />
                <FieldError errors={[error]} />
              </Field>
            )}
          />
          <div>
            <Button isFullWidth variant="project" onClick={handleApplyDuration}>
              应用
            </Button>
          </div>
        </PopoverContent>
      </Popover>
      <Field orientation="horizontal" className="justify-end gap-3">
        <Label
          htmlFor="expire-access"
          className={cn(!duration.isTemporary && "text-muted opacity-70")}
        >
          使访问权限过期
        </Label>
        <Checkbox
          id="expire-access"
          variant="project"
          isChecked={duration.isTemporary}
          isDisabled={Boolean(maxDurationMs)}
          onCheckedChange={(isChecked) => handleExpirationChange(isChecked === true)}
        />
      </Field>
      {errors.duration?.temporaryRange && <FieldError errors={[errors.duration.temporaryRange]} />}
      {matchedPolicy?.maxTimePeriod && (
        <FieldDescription>
          策略允许的最长持续时间： {matchedPolicy.maxTimePeriod}
        </FieldDescription>
      )}
    </Field>
  );
};

export const RequestAccessForm = ({
  policies,
  onClose,
  onSuccess,
  onDirtyChange,
  selectedActions = [],
  secretPath: initialSecretPath,
  environment
}: {
  policies: TAccessApprovalPolicy[];
  selectedActions?: ProjectPermissionActions[];
  secretPath?: string;
  environment?: string;
  onClose?: () => void;
  onSuccess?: () => void;
  onDirtyChange?: (isDirty: boolean) => void;
}) => {
  const { currentProject } = useProject();
  const { subscription } = useSubscription();
  const requestAccess = useCreateAccessRequest();

  const form = useForm<TRequestAccessForm>({
    resolver: zodResolver(requestAccessSchema),
    defaultValues: {
      environmentSlug: environment || currentProject.environments?.[0]?.slug,
      secretPath: initialSecretPath ?? "",
      resources: [{ subject: ProjectPermissionSub.Secrets, actions: selectedActions }],
      duration: { isTemporary: false, temporaryRange: "1h" },
      note: ""
    }
  });

  useEffect(() => {
    onDirtyChange?.(form.formState.isDirty);
  }, [form.formState.isDirty, onDirtyChange]);

  const {
    fields: resourceFields,
    append: appendResource,
    remove: removeResource
  } = useFieldArray({ control: form.control, name: "resources" });

  const selectedEnvironment = form.watch("environmentSlug");
  const secretPath = form.watch("secretPath");
  const resources = form.watch("resources");

  const [isPathFocused, setIsPathFocused] = useState(false);

  const environmentPolicies = useMemo(
    () =>
      policies.filter((policy) =>
        policy.environments.some((env) => env.slug === selectedEnvironment)
      ),
    [policies, selectedEnvironment]
  );
  const policyPaths = useMemo(
    () => [...new Set(environmentPolicies.map((policy) => policy.secretPath))],
    [environmentPolicies]
  );
  const { data: environmentFolders } = useListProjectEnvironmentsFolders(currentProject.id, {
    environment: selectedEnvironment,
    enabled: policyPaths.length > 0
  });
  const folderPaths = useMemo(
    () => environmentFolders?.[selectedEnvironment]?.folders.map((folder) => folder.path) ?? [],
    [environmentFolders, selectedEnvironment]
  );
  // When no policy in the environment is a glob, only the policy paths themselves can be requested.
  const isFixedPathsOnly = policyPaths.length > 0 && !policyPaths.some(isGlobPath);

  const requestedPath = secretPath.trim() ? normalizeFolderPath(secretPath) : "";

  const matchedPolicy = useMemo(
    () =>
      requestedPath ? resolveAccessPolicyForPath(environmentPolicies, requestedPath) : undefined,
    [environmentPolicies, requestedPath]
  );

  const environmentName =
    currentProject.environments?.find((env) => env.slug === selectedEnvironment)?.name ??
    selectedEnvironment;

  const pathIssue = useMemo(() => {
    if (!requestedPath) return null;
    if (!matchedPolicy) {
      return (
        <>
          尚未为以下对象启用访问请求： <code className="font-mono">{requestedPath}</code> 在{" "}
          {environmentName}。请联系项目管理员添加访问策略。
        </>
      );
    }
    if (!environmentFolders) return null;
    const isMatch = picomatch(requestedPath, { strictSlashes: false });
    if (!folderPaths.some((path) => isMatch(path))) {
      return (
        <>
          没有匹配的文件夹 <code className="font-mono">{requestedPath}</code> 在 {environmentName}.
        </>
      );
    }
    return null;
  }, [requestedPath, matchedPolicy, environmentFolders, folderPaths, environmentName]);

  const maxDurationMs = matchedPolicy?.maxTimePeriod ? ms(matchedPolicy.maxTimePeriod) : null;

  // policies with a max time period forbid permanent access and cap the range
  useEffect(() => {
    if (!maxDurationMs || !matchedPolicy?.maxTimePeriod) return;
    const { isTemporary, temporaryRange } = form.getValues("duration");
    const rangeMs = parseAccessDurationMs(temporaryRange);
    if (isTemporary && rangeMs && rangeMs <= maxDurationMs) return;
    form.setValue(
      "duration",
      { isTemporary: true, temporaryRange: matchedPolicy.maxTimePeriod },
      { shouldValidate: true }
    );
  }, [matchedPolicy]);

  const addedSubjects = new Set(resources.map((resource) => resource.subject));
  const availableResources = RESOURCE_CONFIGS.filter(
    (config) =>
      !addedSubjects.has(config.subject) &&
      (config.subject !== ProjectPermissionSub.HoneyTokens || subscription?.honeyTokens)
  );

  // The "select at least one permission" refine reports on the resources array itself,
  // which per-field revalidation never reaches, so it's cleared manually in toggleAction.
  const resourcesFieldError = form.formState.errors.resources;
  const resourcesError = resourcesFieldError?.root ?? resourcesFieldError;

  const toggleAction = (index: number, actionValue: string) => {
    const current = form.getValues(`resources.${index}.actions`);
    const next = current.includes(actionValue)
      ? current.filter((value) => value !== actionValue)
      : [...current, actionValue];
    form.setValue(`resources.${index}.actions`, next, { shouldDirty: true });
    if (form.getValues("resources").some((resource) => resource.actions.length > 0)) {
      form.clearErrors("resources");
    }
  };

  const handleRequestAccess = async (data: TRequestAccessForm) => {
    if (!currentProject) {
      createNotification({
        type: "error",
        text: "未找到工作空间。",
        title: "错误"
      });
      return;
    }

    if (pathIssue) return;

    if (matchedPolicy?.requireJustification && !data.note?.trim()) {
      form.setError(
        "note",
        { type: "custom", message: NOTE_REQUIRED_MESSAGE },
        { shouldFocus: true }
      );
      return;
    }

    const { isTemporary, temporaryRange } = data.duration;

    if (
      matchedPolicy?.maxTimePeriod &&
      (!isTemporary || !temporaryRange || ms(temporaryRange) > ms(matchedPolicy.maxTimePeriod))
    ) {
      createNotification({
        type: "error",
        text: policyMaxDurationMessage(matchedPolicy.maxTimePeriod),
        title: "错误"
      });
      return;
    }

    const conditions = {
      environment: data.environmentSlug,
      secretPath: { $glob: data.secretPath }
    };
    const permissions = data.resources.flatMap(({ subject, actions }) =>
      actions.map((action) => ({ action, subject: [subject], conditions }))
    );

    await requestAccess.mutateAsync({
      projectSlug: currentProject.slug,
      isTemporary,
      ...(isTemporary && temporaryRange && { temporaryRange }),
      permissions,
      note: data.note || undefined
    });

    createNotification({
      type: "success",
      text: "访问请求提交成功"
    });
    form.reset();
    onSuccess?.();
  };

  return (
    <form
      onSubmit={form.handleSubmit(handleRequestAccess)}
      className="flex flex-1 flex-col gap-4 overflow-hidden"
    >
      <div className="flex thin-scrollbar flex-1 flex-col gap-4 overflow-y-auto p-4">
        <Controller
          control={form.control}
          name="environmentSlug"
          render={({ field }) => (
            <Field>
              <FieldLabel htmlFor="environmentSlug">环境</FieldLabel>
              <Combobox
                modal
                options={currentProject?.environments ?? []}
                value={
                  currentProject?.environments?.find(({ slug }) => slug === field.value) ?? null
                }
                onValueChange={(environmentOption) => {
                  if (environmentOption?.slug === field.value) return;
                  field.onChange(environmentOption?.slug ?? "");
                  // clear alongside the env change so both land in one render
                  form.setValue("secretPath", "", {
                    shouldValidate: form.formState.isSubmitted
                  });
                }}
                getOptionValue={(environmentOption) => environmentOption.slug}
                getOptionLabel={(environmentOption) => environmentOption.name}
                id="environmentSlug"
                placeholder="选择环境"
                searchPlaceholder="搜索环境..."
                searchAriaLabel="Search environments"
              />
            </Field>
          )}
        />
        <Controller
          control={form.control}
          name="secretPath"
          render={({ field, fieldState: { error } }) => {
            if (!policyPaths.length) {
              return (
                <Field>
                  <FieldLabel>密钥路径</FieldLabel>
                  <FieldError>
                    尚未在以下位置启用访问请求： {environmentName}。请联系项目管理员添加访问策略。
                  </FieldError>
                </Field>
              );
            }

            const showPathIssue = Boolean(pathIssue) && !isPathFocused;
            let feedback = (
              <FieldDescription>
                {isFixedPathsOnly
                  ? `在 ${environmentName} 中仅可请求这些路径。`
                  : "输入文件夹路径或 glob 模式。请仅请求所需的最小路径范围。"}
              </FieldDescription>
            );
            if (showPathIssue) feedback = <FieldError>{pathIssue}</FieldError>;
            else if (error) feedback = <FieldError errors={[error]} />;

            return (
              <Field>
                <FieldLabel htmlFor="secretPath">密钥路径</FieldLabel>
                {isFixedPathsOnly ? (
                  <Combobox
                    modal
                    options={policyPaths}
                    value={policyPaths.find((path) => path === field.value) ?? null}
                    onValueChange={(path) => field.onChange(path ?? "")}
                    getOptionValue={(path) => path}
                    getOptionLabel={(path) => path}
                    renderOption={(path) => (
                      <span className="flex items-center gap-2 font-mono">
                        <FolderIcon className="size-3.5 text-folder" />
                        {path}
                      </span>
                    )}
                    id="secretPath"
                    isError={showPathIssue || Boolean(error)}
                    placeholder="选择密钥路径"
                    searchPlaceholder="搜索密钥路径..."
                    searchAriaLabel="Search secret paths"
                  />
                ) : (
                  <AccessRequestPathInput
                    id="secretPath"
                    value={field.value}
                    onChange={field.onChange}
                    onFocus={() => setIsPathFocused(true)}
                    onBlur={() => setIsPathFocused(false)}
                    folderPaths={folderPaths}
                    policyPaths={policyPaths}
                    isError={showPathIssue || Boolean(error)}
                  />
                )}
                {feedback}
              </Field>
            );
          }}
        />
        {requestedPath === ENTIRE_SCOPE_PATH && !pathIssue && (
          <Alert variant="warning">
            <TriangleAlertIcon />
            <AlertDescription>
              授予以下位置的所有文件夹： {environmentName}，包括之后创建的文件夹。审批人将看到此请求被标记为“全部范围”。
            </AlertDescription>
          </Alert>
        )}
        {requestedPath && !pathIssue && isGlobPath(requestedPath) && (
          <Field>
            <FieldLabel>已授权的文件夹</FieldLabel>
            <AccessRequestScope secretPath={requestedPath} environment={selectedEnvironment} />
          </Field>
        )}
        <Field>
          <FieldLabel>资源与权限</FieldLabel>
          {resourceFields.map((resourceField, index) => {
            const config = RESOURCE_CONFIGS.find((c) => c.subject === resourceField.subject);
            if (!config) return null;
            const selectedValues = resources[index]?.actions ?? [];

            return (
              <div
                key={resourceField.id}
                className="overflow-hidden rounded-lg border border-border bg-card"
              >
                <div className="flex items-center gap-2.5 border-b border-border px-3 py-2.5">
                  <div
                    className={cn(
                      "flex size-7 items-center justify-center rounded-md border",
                      config.iconTileClassName
                    )}
                  >
                    <config.Icon className="size-4" />
                  </div>
                  <span className="text-sm font-medium text-foreground">{config.label}</span>
                  <IconButton
                    size="xs"
                    variant="ghost-muted"
                    className="ml-auto"
                    aria-label={`移除 ${config.label}`}
                    onClick={() => removeResource(index)}
                  >
                    <XIcon />
                  </IconButton>
                </div>
                <div className="flex flex-wrap gap-2 p-3">
                  {config.actions.map((action) => {
                    const isSelected = selectedValues.includes(action.value);

                    return (
                      <Tooltip key={action.value}>
                        <TooltipTrigger asChild>
                          <Button
                            size="xs"
                            variant={isSelected ? "project" : "outline"}
                            aria-pressed={isSelected}
                            onClick={() => toggleAction(index, action.value)}
                            className={cn(
                              "rounded-md",
                              !isSelected && "text-muted hover:text-foreground"
                            )}
                          >
                            <action.Icon />
                            {action.label}
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>{action.description}</TooltipContent>
                      </Tooltip>
                    );
                  })}
                </div>
              </div>
            );
          })}
          {availableResources.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  isFullWidth
                  className="border-dashed text-label hover:text-foreground"
                >
                  <PlusIcon />
                  添加资源类型
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                className="w-(--radix-dropdown-menu-trigger-width)"
              >
                {availableResources.map((config) => (
                  <DropdownMenuItem
                    key={config.subject}
                    onSelect={() => appendResource({ subject: config.subject, actions: [] })}
                  >
                    <div
                      className={cn(
                        "flex size-6 items-center justify-center rounded-sm border",
                        config.iconTileClassName
                      )}
                    >
                      <config.Icon className="size-3.5" />
                    </div>
                    {config.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <FieldError errors={[resourcesError]} />
        </Field>
        <DurationField form={form} matchedPolicy={matchedPolicy} maxDurationMs={maxDurationMs} />
        <Controller
          control={form.control}
          name="note"
          render={({ field, fieldState: { error } }) => (
            <Field>
              <FieldLabel htmlFor="note">理由</FieldLabel>
              <TextArea
                id="note"
                {...field}
                maxLength={255}
                placeholder="输入此访问请求的理由..."
              />
              {matchedPolicy?.requireJustification && (
                <FieldDescription>
                  此路径的访问策略要求填写说明您需要访问权限的理由。
                </FieldDescription>
              )}
              <FieldError errors={[error]} />
            </Field>
          )}
        />
      </div>
      <SheetFooter className="justify-end border-t">
        <Button type="button" variant="outline" onClick={onClose}>
          取消
        </Button>
        <RequestAccessSubmitButton
          form={form}
          isNoteRequired={Boolean(matchedPolicy?.requireJustification)}
          isPending={form.formState.isSubmitting || requestAccess.isPending}
        />
      </SheetFooter>
    </form>
  );
};
