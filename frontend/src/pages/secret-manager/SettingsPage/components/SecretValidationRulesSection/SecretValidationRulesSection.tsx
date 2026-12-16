/* eslint-disable jsx-a11y/label-has-associated-control */
import { useState } from "react";
import { Controller, FormProvider, useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  CopyIcon,
  EllipsisVerticalIcon,
  InfoIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
  TriangleAlertIcon
} from "lucide-react";

import { copyToClipboardOrNotify, createNotification } from "@app/components/notifications";
import { GlobPatternTooltip, ProjectPermissionCan } from "@app/components/permissions";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Combobox,
  ConfirmationAlertDialog,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  IconButton,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Toggle,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useProject, useProjectPermission } from "@app/context";
import {
  ProjectPermissionSecretValidationRuleActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import {
  SecretValidationRuleType,
  useCreateSecretValidationRule,
  useDeleteSecretValidationRule,
  useListSecretValidationRules,
  useUpdateSecretValidationRule
} from "@app/hooks/api/secretValidationRules";

import { ConstraintCard } from "./ConstraintCard";
import {
  CONSTRAINT_OPTIONS,
  ConstraintTarget,
  ConstraintType,
  DEFAULT_PREVENT_VALUE_REUSE_VERSIONS,
  DYNAMIC_SECRET_PROVIDER_OPTIONS,
  DYNAMIC_SECRET_RULE_DISALLOWED_CONSTRAINTS,
  DynamicSecretRuleProvider,
  flattenConstraints,
  groupConstraintsByTarget,
  RULE_TYPE_LABELS,
  ruleFormSchema,
  RuleType,
  SECRET_ROTATION_PROVIDER_OPTIONS,
  SECRET_ROTATION_RULE_DISALLOWED_CONSTRAINTS,
  SecretRotationRuleProvider,
  TProviderOption,
  TRuleForm
} from "./SecretValidationRulesSection.utils";

const ProviderMultiSelect = <T extends string>({
  label,
  options,
  control,
  error
}: {
  label: string;
  options: TProviderOption<T>[];
  control: any;
  error?: string;
}) => {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor="secret-validation-rule-providers" className="text-xs font-medium text-muted">
        {label}
      </label>
      <Controller
        control={control}
        name="enforcement.providers"
        render={({ field }) => {
          const selected = options.filter((opt) =>
            (field.value as T[] | undefined)?.includes(opt.value)
          );
          return (
            <Combobox
              id="secret-validation-rule-providers"
              multiple
              placeholder="选择提供商..."
              value={selected}
              onValueChange={(next) => field.onChange(next.map((o) => o.value))}
              options={options}
              getOptionValue={(o) => o.value}
              getOptionKeywords={(o) => [o.value]}
              getOptionLabel={(o) => o.label}
              isError={Boolean(error)}
            />
          );
        }}
      />
      {error && <p className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
};

const RuleFormContent = ({
  defaultValues,
  isEditing,
  initialIsActive = true,
  environments,
  onClose,
  onSubmit
}: {
  defaultValues?: Partial<TRuleForm>;
  isEditing: boolean;
  initialIsActive?: boolean;
  environments: { slug: string; name: string }[];
  onClose: () => void;
  onSubmit: (data: TRuleForm, isActive?: boolean) => void;
}) => {
  const [isActive, setIsActive] = useState(initialIsActive);

  const form = useForm<TRuleForm>({
    resolver: zodResolver(ruleFormSchema),
    defaultValues: defaultValues || {
      name: "",
      description: "",
      environment: null,
      folderPath: "/**",
      enforcement: {
        type: RuleType.StaticSecrets,
        constraints: []
      }
    }
  });

  const {
    handleSubmit,
    control,
    formState: { errors }
  } = form;

  const { fields, append, remove, replace } = useFieldArray({
    control,
    name: "enforcement.constraints"
  });

  const watchedConstraints = form.watch("enforcement.constraints");
  const watchedRuleType = form.watch("enforcement.type");
  const isGeneratedCredentialRule =
    watchedRuleType === RuleType.DynamicSecrets || watchedRuleType === RuleType.SecretRotations;
  const disallowedConstraintTypes = (() => {
    if (watchedRuleType === RuleType.DynamicSecrets)
      return DYNAMIC_SECRET_RULE_DISALLOWED_CONSTRAINTS;
    if (watchedRuleType === RuleType.SecretRotations)
      return SECRET_ROTATION_RULE_DISALLOWED_CONSTRAINTS;
    return [] as ConstraintType[];
  })();
  const usedConstraintPairs = new Set(watchedConstraints?.map((c) => `${c.type}:${c.appliesTo}`));
  // Regex generation uses RandExp on the produced string and cannot honor
  // separate min/max length constraints — the regex pattern dictates the
  // output length. Warn when both are configured.
  const hasRegexLengthConflict = (() => {
    const hasRegex = watchedConstraints?.some((c) => c.type === ConstraintType.RegexPattern);
    const hasLength = watchedConstraints?.some(
      (c) => c.type === ConstraintType.MinLength || c.type === ConstraintType.MaxLength
    );
    return Boolean(hasRegex && hasLength);
  })();

  // Oracle 12c and older limits passwords to 30 characters. Show a heads-up
  // when OracleDB is selected and a constraint actually exceeds that limit:
  // min/max length > 30, or any regex (whose output length can't be checked
  // statically).
  const ORACLE_12C_MAX_PASSWORD_LENGTH = 30;
  const watchedEnforcement = form.watch("enforcement");
  const showOracleLengthWarning = (() => {
    if (watchedEnforcement.type !== RuleType.SecretRotations) return false;
    if (!watchedEnforcement.providers.includes(SecretRotationRuleProvider.OracleDBCredentials))
      return false;
    return watchedConstraints?.some((c) => {
      if (c.type === ConstraintType.RegexPattern) return true;
      if (c.type === ConstraintType.MinLength || c.type === ConstraintType.MaxLength) {
        return Number(c.value) > ORACLE_12C_MAX_PASSWORD_LENGTH;
      }
      return false;
    });
  })();
  const availableConstraintOptions = CONSTRAINT_OPTIONS.filter((opt) => {
    if (disallowedConstraintTypes.includes(opt.type)) return false;
    const targets = isGeneratedCredentialRule
      ? [ConstraintTarget.GeneratedPassword]
      : opt.allowedTargets || [ConstraintTarget.SecretKey, ConstraintTarget.SecretValue];
    return targets.some((target) => !usedConstraintPairs.has(`${opt.type}:${target}`));
  });

  return (
    <FormProvider {...form}>
      <form
        onSubmit={handleSubmit((data) => onSubmit(data, isEditing ? isActive : undefined))}
        className="flex h-full flex-col"
      >
        {isEditing && (
          <div className="flex items-center justify-between border-b border-border px-6 py-3">
            <span className="text-xs text-muted">{isActive ? "已启用" : "已禁用"}</span>
            <Toggle checked={isActive} onCheckedChange={setIsActive} variant="project" />
          </div>
        )}
        <div
          className={`flex-1 space-y-6 p-6 transition-opacity ${!isActive ? "pointer-events-none opacity-40" : ""}`}
        >
          {/* Name & Description */}
          <div className="space-y-4">
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-muted">名称</label>
              <Controller
                control={control}
                name="name"
                render={({ field }) => (
                  <Input
                    {...field}
                    placeholder="例如 生产环境密钥命名"
                    isError={Boolean(errors.name)}
                    autoComplete="off"
                    name="validation-rule-name"
                  />
                )}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-muted">描述（可选）</label>
              <Controller
                control={control}
                name="description"
                render={({ field }) => (
                  <Input
                    {...field}
                    value={field.value ?? ""}
                    placeholder="此规则的简短描述"
                  />
                )}
              />
            </div>
          </div>

          {/* Rule Type */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-muted">规则类型</label>
            <Controller
              control={control}
              name="enforcement.type"
              render={({ field: { value, onChange } }) => (
                <Select
                  value={value}
                  onValueChange={(next) => {
                    onChange(next);
                    replace([]);
                    if (next !== RuleType.StaticSecrets) {
                      form.setValue("enforcement.providers" as never, [] as never, {
                        shouldDirty: true,
                        shouldValidate: false
                      });
                    }
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    {(Object.values(RuleType) as RuleType[]).map((t) => (
                      <SelectItem key={t} value={t}>
                        {RULE_TYPE_LABELS[t]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          {/* Providers */}
          {watchedRuleType === RuleType.DynamicSecrets && (
            <ProviderMultiSelect<DynamicSecretRuleProvider>
              label="动态密钥提供程序"
              options={DYNAMIC_SECRET_PROVIDER_OPTIONS}
              control={control}
              error={
                // discriminated form types: providers only exists on this arm
                (errors.enforcement as { providers?: { message?: string } } | undefined)?.providers
                  ?.message
              }
            />
          )}
          {watchedRuleType === RuleType.SecretRotations && (
            <ProviderMultiSelect<SecretRotationRuleProvider>
              label="轮换提供程序"
              options={SECRET_ROTATION_PROVIDER_OPTIONS}
              control={control}
              error={
                (errors.enforcement as { providers?: { message?: string } } | undefined)?.providers
                  ?.message
              }
            />
          )}

          {/* Scope */}
          <div>
            <h4 className="mb-3 text-sm font-normal text-foreground">范围</h4>
            <div className="space-y-4">
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-muted">环境</label>
                <Controller
                  control={control}
                  name="environment"
                  render={({ field: { value, onChange } }) => (
                    <Select
                      value={value ?? "all"}
                      onValueChange={(val) => onChange(val === "all" ? null : val)}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="所有环境" />
                      </SelectTrigger>
                      <SelectContent position="popper">
                        <SelectItem value="all">所有环境</SelectItem>
                        {environments.map((env) => (
                          <SelectItem key={env.slug} value={env.slug}>
                            {env.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-muted">
                  <div className="flex items-center gap-2">
                    <p>文件夹路径</p>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <InfoIcon className="size-4 text-muted" />
                      </TooltipTrigger>
                      <TooltipContent className="max-w-xs text-wrap">
                        <GlobPatternTooltip />
                      </TooltipContent>
                    </Tooltip>
                  </div>
                </label>
                <Controller
                  control={control}
                  name="folderPath"
                  render={({ field, fieldState: { error } }) => (
                    <div>
                      <Input {...field} placeholder="/**" isError={Boolean(error)} />
                      {error?.message && (
                        <p className="mt-1 text-xs text-danger">{error.message}</p>
                      )}
                    </div>
                  )}
                />
              </div>
            </div>
          </div>

          {hasRegexLengthConflict && (
            <Alert variant="warning">
              <TriangleAlertIcon />
              <AlertTitle>正则表达式模式优先于长度约束</AlertTitle>
              <AlertDescription>
                <p>
                  设置正则表达式模式后，系统将直接根据该模式生成值，并忽略最小/最大长度限制。请在正则表达式模式内部定义长度要求
                  <br /> (e.g.{" "}
                  <code className="rounded-md bg-surface-hover px-1 py-0.5">{"[A-Z]{12,20}"}</code>
                  ).
                </p>
              </AlertDescription>
            </Alert>
          )}

          {showOracleLengthWarning && (
            <Alert variant="warning">
              <TriangleAlertIcon />
              <AlertTitle>Oracle 12c 密码长度限制</AlertTitle>
              <AlertDescription>
                如果您使用的是 Oracle 12c 或更早版本，密码长度限制为 30 个字符。请确保长度和格式约束在此限制范围内，以免轮换失败。
              </AlertDescription>
            </Alert>
          )}

          {/* Constraints */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h4 className="text-sm font-normal text-foreground">校验约束</h4>
              {availableConstraintOptions.length > 0 && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button type="button" variant="outline" size="xs">
                      <PlusIcon className="size-4" />
                      添加约束
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {availableConstraintOptions.map((opt) => {
                      const targets = isGeneratedCredentialRule
                        ? [ConstraintTarget.GeneratedPassword]
                        : opt.allowedTargets || [
                            ConstraintTarget.SecretValue,
                            ConstraintTarget.SecretKey
                          ];
                      const defaultTarget =
                        targets.find((t) => !usedConstraintPairs.has(`${opt.type}:${t}`)) ??
                        targets[0];

                      return (
                        <DropdownMenuItem
                          key={opt.type}
                          onClick={() =>
                            append({
                              type: opt.type,
                              appliesTo: defaultTarget,
                              ...(opt.type === ConstraintType.PreventValueReuse
                                ? {
                                    value: String(DEFAULT_PREVENT_VALUE_REUSE_VERSIONS),
                                    checkPreviousVersions: true,
                                    checkOtherSecretsInScope: false
                                  }
                                : { value: "" })
                            })
                          }
                        >
                          <opt.icon className="mr-2 size-4" />
                          <div>
                            <div className="text-sm">{opt.label}</div>
                            <div className="text-xs text-muted">{opt.description}</div>
                          </div>
                        </DropdownMenuItem>
                      );
                    })}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>

            {fields.length === 0 && (
              <div className="rounded-md border border-dashed border-border py-8 text-center">
                <p className="text-sm text-muted">尚未添加任何约束</p>
                {(errors.enforcement?.constraints?.root?.message ||
                  errors.enforcement?.constraints?.message) && (
                  <p className="mt-1 text-xs text-danger">
                    {errors.enforcement?.constraints?.root?.message ||
                      errors.enforcement?.constraints?.message}
                  </p>
                )}
              </div>
            )}

            <div className="space-y-3">
              {fields.map((field, idx) => (
                <ConstraintCard key={field.id} index={idx} onRemove={() => remove(idx)} />
              ))}
            </div>

            {fields.length > 0 &&
              (errors.enforcement?.constraints?.root?.message ||
                errors.enforcement?.constraints?.message) && (
                <p className="mt-1 text-xs text-danger">
                  {errors.enforcement?.constraints?.root?.message ||
                    errors.enforcement?.constraints?.message}
                </p>
              )}
          </div>
        </div>

        {/* Footer */}
        <SheetFooter className="justify-end border-t">
          <Button type="button" variant="ghost" onClick={onClose}>
            取消
          </Button>
          <Button variant="project" type="submit">
            {isEditing ? "保存更改" : "创建规则"}
          </Button>
        </SheetFooter>
      </form>
    </FormProvider>
  );
};

type SheetState =
  | { open: false }
  | { open: true; mode: "create" }
  | { open: true; mode: "edit"; ruleId: string };

export const SecretValidationRulesSection = () => {
  const { currentProject } = useProject();
  const { permission } = useProjectPermission();

  const canReadRules = permission.can(
    ProjectPermissionSecretValidationRuleActions.Read,
    ProjectPermissionSub.SecretValidationRules
  );

  const [sheetState, setSheetState] = useState<SheetState>({ open: false });
  const [deleteRuleId, setDeleteRuleId] = useState<string | null>(null);

  const { data: rules = [], isLoading } = useListSecretValidationRules(
    { projectId: currentProject.id },
    { enabled: canReadRules }
  );

  const createRule = useCreateSecretValidationRule();
  const updateRule = useUpdateSecretValidationRule();
  const deleteRule = useDeleteSecretValidationRule();

  const ruleToDelete = rules.find((rule) => rule.id === deleteRuleId);

  const handleDelete = async () => {
    if (!ruleToDelete) return;
    await deleteRule
      .mutateAsync({
        projectId: currentProject.id,
        ruleId: ruleToDelete.id,
        type: ruleToDelete.type
      })
      .finally(() => setDeleteRuleId(null));
  };

  const handleClose = () => setSheetState({ open: false });

  const handleSubmit = async (data: TRuleForm, isActive?: boolean) => {
    // The editor keeps constraints in a list; the API groups them by what they apply to.
    const { type } = data.enforcement;
    const grouped = groupConstraintsByTarget(data.enforcement.constraints);
    const isStaticRule = type === RuleType.StaticSecrets;

    const generatedConfig = {
      providers: "providers" in data.enforcement ? data.enforcement.providers : [],
      passwordConstraints: grouped[ConstraintTarget.GeneratedPassword] ?? {}
    };

    const scope = {
      projectId: currentProject.id,
      type,
      name: data.name,
      description: data.description,
      secretPath: data.folderPath
    };

    if (sheetState.open && sheetState.mode === "edit") {
      await updateRule.mutateAsync({
        ...scope,
        ruleId: sheetState.ruleId,
        isActive,
        environment: data.environment,
        // A target with no constraints left is sent as null, so removing its last card clears it on
        // the rule rather than reading as "leave it alone".
        ...(isStaticRule
          ? {
              keyConstraints: grouped[ConstraintTarget.SecretKey] ?? null,
              valueConstraints: grouped[ConstraintTarget.SecretValue] ?? null
            }
          : generatedConfig)
      });
      createNotification({ text: "规则已更新", type: "success" });
    } else {
      await createRule.mutateAsync({
        ...scope,
        environment: data.environment ?? undefined,
        ...(isStaticRule
          ? {
              keyConstraints: grouped[ConstraintTarget.SecretKey],
              valueConstraints: grouped[ConstraintTarget.SecretValue]
            }
          : generatedConfig)
      });
      createNotification({ text: "规则已创建", type: "success" });
    }
    handleClose();
  };

  const editingRule =
    sheetState.open && sheetState.mode === "edit"
      ? rules.find((r) => r.id === sheetState.ruleId)
      : undefined;

  const editingDefaults: Partial<TRuleForm> | undefined = editingRule
    ? ({
        name: editingRule.name,
        description: editingRule.description ?? undefined,
        environment: editingRule.environment?.slug ?? null,
        folderPath: editingRule.secretPath,
        enforcement: {
          type: editingRule.type,
          constraints:
            editingRule.type === SecretValidationRuleType.StaticSecrets
              ? [
                  ...flattenConstraints(editingRule.keyConstraints, ConstraintTarget.SecretKey),
                  ...flattenConstraints(editingRule.valueConstraints, ConstraintTarget.SecretValue)
                ]
              : flattenConstraints(
                  editingRule.passwordConstraints,
                  ConstraintTarget.GeneratedPassword
                ),
          ...("providers" in editingRule && { providers: editingRule.providers })
        }
      } as Partial<TRuleForm>)
    : undefined;

  const isEditing = sheetState.open && sheetState.mode === "edit";

  if (!canReadRules) return null;

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle>密钥验证规则</CardTitle>
        <CardDescription>
          定义在写入静态密钥的键和值时，以及为动态密钥和密钥轮换生成密码时应用的约束条件。
        </CardDescription>
        <CardAction>
          <ProjectPermissionCan
            I={ProjectPermissionSecretValidationRuleActions.Create}
            a={ProjectPermissionSub.SecretValidationRules}
          >
            {(isAllowed) => (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span>
                    <Button
                      isDisabled={!isAllowed}
                      variant="project"
                      size="sm"
                      onClick={() => setSheetState({ open: true, mode: "create" })}
                    >
                      <PlusIcon className="size-4" />
                      创建规则
                    </Button>
                  </span>
                </TooltipTrigger>
                <TooltipContent side="top" hidden={isAllowed}>
                  <p>访问受限</p>
                </TooltipContent>
              </Tooltip>
            )}
          </ProjectPermissionCan>
        </CardAction>
      </CardHeader>
      <CardContent>
        {isLoading && (
          <div className="flex items-center justify-center py-12">
            <p className="text-sm text-muted">正在加载规则...</p>
          </div>
        )}
        {!isLoading && rules.length === 0 ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyTitle>未配置任何验证规则</EmptyTitle>
              <EmptyDescription>
                创建规则以对密钥和值强制执行校验约束
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <ProjectPermissionCan
                I={ProjectPermissionSecretValidationRuleActions.Create}
                a={ProjectPermissionSub.SecretValidationRules}
              >
                {(isAllowed) => (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span>
                        <Button
                          variant="outline"
                          size="xs"
                          isDisabled={!isAllowed}
                          onClick={() => setSheetState({ open: true, mode: "create" })}
                        >
                          <PlusIcon className="size-4" />
                          创建规则
                        </Button>
                      </span>
                    </TooltipTrigger>
                    <TooltipContent side="top" hidden={isAllowed}>
                      <p>访问受限</p>
                    </TooltipContent>
                  </Tooltip>
                )}
              </ProjectPermissionCan>
            </EmptyContent>
          </Empty>
        ) : (
          !isLoading && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>名称</TableHead>
                  <TableHead>类型</TableHead>
                  <TableHead>范围</TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead variant="action" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rules.map((rule) => (
                  <TableRow key={rule.id}>
                    <TableCell className="py-3">
                      <div className="flex items-center">
                        <span className="text-sm font-medium text-foreground">{rule.name}</span>
                        {rule.description && (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <InfoIcon className="ml-1.5 size-3.5 text-muted" />
                            </TooltipTrigger>
                            <TooltipContent>{rule.description}</TooltipContent>
                          </Tooltip>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="py-3">
                      <Badge variant="neutral">{RULE_TYPE_LABELS[rule.type]}</Badge>
                    </TableCell>
                    <TableCell className="py-3">
                      <div className="flex items-center gap-1.5">
                        <Badge variant="neutral">
                          {rule.environment?.name ?? "所有环境"}
                        </Badge>
                        <Badge variant="neutral">{rule.secretPath}</Badge>
                      </div>
                    </TableCell>
                    <TableCell className="py-3">
                      <Badge variant={rule.isActive ? "success" : "neutral"}>
                        {rule.isActive ? "启用" : "未启用"}
                      </Badge>
                    </TableCell>
                    <TableCell variant="action" className="py-3">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <IconButton aria-label="操作" variant="ghost" size="xs">
                            <EllipsisVerticalIcon className="size-4" />
                          </IconButton>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onClick={async () => {
                              if (!(await copyToClipboardOrNotify(rule.id))) return;
                              createNotification({
                                text: "规则 ID 已复制到剪贴板",
                                type: "success"
                              });
                            }}
                          >
                            <CopyIcon className="mr-2 size-4" />
                            复制规则 ID
                          </DropdownMenuItem>
                          <ProjectPermissionCan
                            I={ProjectPermissionSecretValidationRuleActions.Edit}
                            a={ProjectPermissionSub.SecretValidationRules}
                          >
                            {(isAllowed) => (
                              <DropdownMenuItem
                                isDisabled={!isAllowed}
                                onClick={() =>
                                  setSheetState({ open: true, mode: "edit", ruleId: rule.id })
                                }
                              >
                                <PencilIcon className="mr-2 size-4" />
                                编辑
                              </DropdownMenuItem>
                            )}
                          </ProjectPermissionCan>
                          <ProjectPermissionCan
                            I={ProjectPermissionSecretValidationRuleActions.Delete}
                            a={ProjectPermissionSub.SecretValidationRules}
                          >
                            {(isAllowed) => (
                              <DropdownMenuItem
                                variant="danger"
                                isDisabled={!isAllowed}
                                onClick={() => setDeleteRuleId(rule.id)}
                              >
                                <TrashIcon className="mr-2 size-4" />
                                删除
                              </DropdownMenuItem>
                            )}
                          </ProjectPermissionCan>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )
        )}
      </CardContent>

      <ConfirmationAlertDialog
        isOpen={deleteRuleId !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteRuleId(null);
        }}
        title={`删除“${ruleToDelete?.name ?? "validation rule"}”`}
        description="将不再根据此规则检查密钥。此操作无法撤销。"
        confirmKey={ruleToDelete?.name ?? ""}
        isPending={deleteRule.isPending}
        onConfirm={handleDelete}
      />

      <Sheet open={sheetState.open} onOpenChange={(open) => !open && handleClose()}>
        <SheetContent className="flex h-full flex-col gap-y-0 overflow-y-auto sm:max-w-lg">
          <SheetHeader className="border-b">
            <SheetTitle>{isEditing ? "编辑规则" : "创建规则"}</SheetTitle>
            <SheetDescription>
              {isEditing ? "修改此验证规则" : "定义新的密钥校验规则"}
            </SheetDescription>
          </SheetHeader>
          {sheetState.open && (
            <RuleFormContent
              key={isEditing ? editingRule?.id : "create"}
              defaultValues={editingDefaults}
              isEditing={isEditing}
              initialIsActive={editingRule?.isActive ?? true}
              environments={currentProject.environments}
              onClose={handleClose}
              onSubmit={handleSubmit}
            />
          )}
        </SheetContent>
      </Sheet>
    </Card>
  );
};
