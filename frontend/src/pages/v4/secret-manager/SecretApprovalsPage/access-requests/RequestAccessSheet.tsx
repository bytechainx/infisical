import { useId, useMemo, useState } from "react";
import { useDiscardChangesGuard } from "@infisical/cipher/hooks/use-discard-changes-guard";
import { Alert } from "@infisical/cipher/ui/alert";
import { DiscardChangesAlertDialog } from "@infisical/cipher/ui/alert-dialog";
import { Button } from "@infisical/cipher/ui/button";
import { Card } from "@infisical/cipher/ui/card";
import { Checkbox } from "@infisical/cipher/ui/checkbox";
import { Combobox } from "@infisical/cipher/ui/combobox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "@infisical/cipher/ui/dropdown-menu";
import { DurationInput } from "@infisical/cipher/ui/duration-input";
import { Field } from "@infisical/cipher/ui/field";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { GlobPatternHelp, SecretPathInput } from "@infisical/cipher/ui/secret-path-input";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from "@infisical/cipher/ui/sheet";
import { Textarea } from "@infisical/cipher/ui/textarea";
import { Tooltip } from "@infisical/cipher/ui/tooltip";
import ms from "ms";

import {
  ProjectPermissionActions,
  ProjectPermissionDynamicSecretActions,
  ProjectPermissionHoneyTokenActions,
  ProjectPermissionSecretRotationActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import type { TAccessApprovalPolicy } from "@app/hooks/api/accessApproval/types";
import type { Project } from "@app/hooks/api/projects/types";
import {
  getAccessDurationLabel,
  parseAccessDurationMs
} from "@app/pages/secret-manager/SecretApprovalsPage/components/AccessApprovalRequest/AccessApprovalRequest.utils";

import { failed, saved } from "../../../access/toast";
import { useV4Adapter } from "../../../data/adapters";
import { AccessRequestScope } from "./AccessRequestScope";
import {
  ENTIRE_SCOPE_PATH,
  getChildFolderNames,
  getNavigableFolders,
  getMatchingFolders,
  isGlobPath,
  normalizeFolderPath,
  resolveAccessPolicyForPath
} from "./scope";

type ResourceAction = { value: string; label: string; description: string };

const RESOURCES: { subject: ProjectPermissionSub; label: string; actions: ResourceAction[] }[] = [
  {
    subject: ProjectPermissionSub.Secrets,
    label: "密钥",
    actions: [
      { value: ProjectPermissionActions.Read, label: "查看", description: "读取密钥值" },
      {
        value: ProjectPermissionActions.Create,
        label: "创建",
        description: "创建新密钥"
      },
      {
        value: ProjectPermissionActions.Edit,
        label: "修改",
        description: "更新现有密钥"
      },
      {
        value: ProjectPermissionActions.Delete,
        label: "删除",
        description: "删除现有密钥"
      }
    ]
  },
  {
    subject: ProjectPermissionSub.SecretFolders,
    label: "文件夹",
    actions: [
      {
        value: ProjectPermissionActions.Create,
        label: "创建",
        description: "创建新文件夹以整理密钥"
      },
      {
        value: ProjectPermissionActions.Edit,
        label: "修改",
        description: "重命名或修改文件夹属性"
      },
      {
        value: ProjectPermissionActions.Delete,
        label: "删除",
        description: "删除文件夹及其内容"
      }
    ]
  },
  {
    subject: ProjectPermissionSub.DynamicSecrets,
    label: "动态密钥",
    actions: [
      {
        value: ProjectPermissionDynamicSecretActions.ReadRootCredential,
        label: "查看",
        description: "查看用于生成动态密钥的根凭据"
      },
      {
        value: ProjectPermissionDynamicSecretActions.CreateRootCredential,
        label: "创建",
        description: "为动态密钥配置新的根凭据"
      },
      {
        value: ProjectPermissionDynamicSecretActions.EditRootCredential,
        label: "修改",
        description: "更新现有根凭据配置"
      },
      {
        value: ProjectPermissionDynamicSecretActions.DeleteRootCredential,
        label: "删除",
        description: "删除根凭据配置"
      },
      {
        value: ProjectPermissionDynamicSecretActions.Lease,
        label: "租约",
        description: "创建并吊销动态密钥租约"
      }
    ]
  },
  {
    subject: ProjectPermissionSub.SecretRotation,
    label: "密钥轮换",
    actions: [
      {
        value: ProjectPermissionSecretRotationActions.Read,
        label: "查看",
        description: "查看密钥轮换配置"
      },
      {
        value: ProjectPermissionSecretRotationActions.ReadGeneratedCredentials,
        label: "读取凭据",
        description: "访问轮换后的凭据值"
      },
      {
        value: ProjectPermissionSecretRotationActions.Create,
        label: "创建",
        description: "创建新的密钥轮换配置"
      },
      {
        value: ProjectPermissionSecretRotationActions.Edit,
        label: "修改",
        description: "更新轮换配置"
      },
      {
        value: ProjectPermissionSecretRotationActions.Delete,
        label: "删除",
        description: "删除轮换配置"
      },
      {
        value: ProjectPermissionSecretRotationActions.RotateSecrets,
        label: "轮换",
        description: "手动触发密钥轮换"
      }
    ]
  },
  {
    subject: ProjectPermissionSub.SecretImports,
    label: "密钥导入",
    actions: [
      {
        value: ProjectPermissionActions.Read,
        label: "查看",
        description: "查看从其他项目导入的密钥"
      },
      {
        value: ProjectPermissionActions.Create,
        label: "创建",
        description: "设置新的密钥导入"
      },
      {
        value: ProjectPermissionActions.Edit,
        label: "修改",
        description: "更改导入配置"
      },
      {
        value: ProjectPermissionActions.Delete,
        label: "删除",
        description: "移除密钥导入"
      }
    ]
  },
  {
    subject: ProjectPermissionSub.HoneyTokens,
    label: "蜜罐令牌",
    actions: [
      {
        value: ProjectPermissionHoneyTokenActions.Read,
        label: "查看",
        description: "查看蜜罐令牌和事件"
      },
      {
        value: ProjectPermissionHoneyTokenActions.ReadCredentials,
        label: "读取凭据",
        description: "显示蜜罐令牌凭据"
      },
      {
        value: ProjectPermissionHoneyTokenActions.Create,
        label: "创建",
        description: "创建蜜罐令牌"
      },
      {
        value: ProjectPermissionHoneyTokenActions.Edit,
        label: "修改",
        description: "更新蜜罐令牌元数据和映射"
      },
      {
        value: ProjectPermissionHoneyTokenActions.Reset,
        label: "重置",
        description: "重置已触发的蜜罐令牌"
      },
      {
        value: ProjectPermissionHoneyTokenActions.Revoke,
        label: "撤销",
        description: "吊销蜜罐令牌和凭据"
      }
    ]
  }
];

const INVALID_DURATION = "Enter a duration greater than 0.";
const maxDurationMessage = (maxTimePeriod: string) =>
  `Requested access duration is limited to ${maxTimePeriod} by policy`;

type Resource = { subject: ProjectPermissionSub; actions: string[] };
type Draft = {
  environment: string;
  secretPath: string;
  resources: Resource[];
  isTemporary: boolean;
  temporaryRange: string;
  note: string;
};
type Errors = Partial<Record<"secretPath" | "resources" | "temporaryRange", string>>;

const SecretPathField = ({
  projectId,
  environment,
  environmentName,
  policyPaths,
  folderPaths,
  value,
  requestedPath,
  pathIssue,
  error,
  onChange
}: {
  projectId: string;
  environment: string;
  environmentName: string;
  policyPaths: string[];
  folderPaths?: string[];
  value: string;
  requestedPath: string;
  pathIssue?: string;
  error?: string;
  onChange: (secretPath: string) => void;
}) => {
  const [parentPath, setParentPath] = useState("/");
  const [isPathFocused, setIsPathFocused] = useState(false);
  const isFixedPathsOnly = policyPaths.length > 0 && !policyPaths.some(isGlobPath);
  const navigableFolders = useMemo(
    () => getNavigableFolders(folderPaths ?? [], policyPaths),
    [folderPaths, policyPaths]
  );
  const pathError = error ?? (isPathFocused ? undefined : pathIssue);

  return (
    <>
      {isFixedPathsOnly || !policyPaths.length ? (
        <Field
          label="密钥路径"
          error={
            policyPaths.length
              ? pathError
              : `Access requests are not enabled in ${environmentName}. Ask a project admin to add an access policy.`
          }
          description={
            policyPaths.length
              ? `在 ${environmentName} 中仅可请求这些路径。`
              : undefined
          }
        >
          <Combobox
            label="密钥路径"
            mono
            options={policyPaths.map((path) => ({ value: path, label: path }))}
            value={value}
            disabled={!policyPaths.length}
            invalid={Boolean(pathError)}
            placeholder="选择密钥路径"
            onValueChange={onChange}
          />
        </Field>
      ) : (
        <Field
          label="密钥路径"
          help={<GlobPatternHelp />}
          error={pathError}
          description="输入文件夹路径或 glob 模式。请仅请求所需的最小路径范围。"
        >
          <SecretPathInput
            icon="folder"
            placeholder="/folder/subfolder"
            value={value}
            invalid={Boolean(pathError)}
            folders={getChildFolderNames(navigableFolders, parentPath)}
            onParentPathChange={setParentPath}
            onChange={onChange}
            onFocus={() => setIsPathFocused(true)}
            onBlur={() => setIsPathFocused(false)}
          />
        </Field>
      )}
      {requestedPath === ENTIRE_SCOPE_PATH && !pathIssue && (
        <Alert tone="warn">
          {`授予 ${environmentName} 中的所有文件夹（包括后续创建的文件夹）。审批人将看到此请求被标记为全部范围。`}
        </Alert>
      )}
      {requestedPath && !pathIssue && isGlobPath(requestedPath) && (
        <Field label="已授权的文件夹">
          <AccessRequestScope
            projectId={projectId}
            environment={environment}
            secretPath={requestedPath}
          />
        </Field>
      )}
    </>
  );
};

export const RequestAccessSheet = ({
  project,
  policies,
  honeyTokens,
  defaults,
  onClose
}: {
  project: Project;
  policies: TAccessApprovalPolicy[];
  honeyTokens: boolean;
  defaults?: { environment: string; secretPath: string; actions: string[] };
  onClose: () => void;
}) => {
  const approvals = useV4Adapter("accessApprovals");
  const createRequest = approvals.useCreateRequest();
  const formId = useId();
  const defaultPolicy =
    defaults &&
    resolveAccessPolicyForPath(
      policies.filter((policy) =>
        policy.environments.some((env) => env.slug === defaults.environment)
      ),
      normalizeFolderPath(defaults.secretPath)
    );
  const initial: Draft = {
    environment: defaults?.environment ?? project.environments[0]?.slug ?? "",
    secretPath: defaults?.secretPath ?? "",
    resources: [{ subject: ProjectPermissionSub.Secrets, actions: defaults?.actions ?? [] }],
    isTemporary: Boolean(defaultPolicy?.maxTimePeriod),
    temporaryRange: defaultPolicy?.maxTimePeriod ?? "1h",
    note: ""
  };
  const [draft, setDraft] = useState(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [pending, setPending] = useState(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);
  const { requestDiscard, discardDialogProps } = useDiscardChangesGuard({
    isDirty: dirty,
    onDiscard: onClose
  });

  const environmentPolicies = useMemo(
    () =>
      policies.filter((policy) =>
        policy.environments.some((env) => env.slug === draft.environment)
      ),
    [policies, draft.environment]
  );
  const policyPaths = useMemo(
    () => [...new Set(environmentPolicies.map((policy) => policy.secretPath))],
    [environmentPolicies]
  );
  const { data: folderPaths } = approvals.useEnvironmentFolderPaths({
    projectId: project.id,
    environment: draft.environment,
    enabled: policyPaths.length > 0
  });
  const environmentName =
    project.environments.find((env) => env.slug === draft.environment)?.name ?? draft.environment;
  const requestedPath = draft.secretPath.trim() ? normalizeFolderPath(draft.secretPath) : "";
  const matchedPolicy = requestedPath
    ? resolveAccessPolicyForPath(environmentPolicies, requestedPath)
    : undefined;

  let pathIssue: string | undefined;
  if (requestedPath && !matchedPolicy)
    pathIssue = `Access requests are not enabled for ${requestedPath} in ${environmentName}. Ask a project admin to add an access policy.`;
  else if (requestedPath && folderPaths && !getMatchingFolders(requestedPath, folderPaths).length)
    pathIssue = `No folder matches ${requestedPath} in ${environmentName}.`;
  const maxDurationMs = matchedPolicy?.maxTimePeriod ? ms(matchedPolicy.maxTimePeriod) : null;
  const addedSubjects = new Set(draft.resources.map((resource) => resource.subject));
  const available = RESOURCES.filter(
    (config) =>
      !addedSubjects.has(config.subject) &&
      (config.subject !== ProjectPermissionSub.HoneyTokens || honeyTokens)
  );

  const update = (patch: Partial<Draft>, cleared: (keyof Errors)[] = []) => {
    setDraft((current) => ({ ...current, ...patch }));
    if (cleared.length)
      setErrors((current) => {
        const next = { ...current };
        cleared.forEach((key) => delete next[key]);
        return next;
      });
  };

  const choosePath = (secretPath: string) => {
    const policy = secretPath.trim()
      ? resolveAccessPolicyForPath(environmentPolicies, normalizeFolderPath(secretPath))
      : undefined;
    const policyMax = policy?.maxTimePeriod ? ms(policy.maxTimePeriod) : null;
    const rangeMs = parseAccessDurationMs(draft.temporaryRange);
    const withinPolicy = draft.isTemporary && rangeMs && policyMax && rangeMs <= policyMax;
    update(
      policy?.maxTimePeriod && !withinPolicy
        ? { secretPath, isTemporary: true, temporaryRange: policy.maxTimePeriod }
        : { secretPath },
      ["secretPath", "temporaryRange"]
    );
  };

  const setResourceActions = (index: number, actions: string[]) =>
    update(
      {
        resources: draft.resources.map((resource, position) =>
          position === index ? { ...resource, actions } : resource
        )
      },
      ["resources"]
    );

  const submit = async () => {
    const rangeMs = parseAccessDurationMs(draft.temporaryRange);
    let rangeError: string | undefined;
    if (draft.isTemporary && !rangeMs) rangeError = INVALID_DURATION;
    else if (
      matchedPolicy?.maxTimePeriod &&
      maxDurationMs &&
      (!draft.isTemporary || (rangeMs ?? 0) > maxDurationMs)
    )
      rangeError = maxDurationMessage(matchedPolicy.maxTimePeriod);
    const next: Errors = {
      secretPath: requestedPath ? pathIssue : "Enter a secret path",
      resources: draft.resources.some((resource) => resource.actions.length)
        ? undefined
        : "Select at least one permission",
      temporaryRange: rangeError
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    const conditions = {
      environment: draft.environment,
      secretPath: { $glob: requestedPath }
    };
    setPending(true);
    try {
      await createRequest.mutateAsync({
        projectSlug: project.slug,
        isTemporary: draft.isTemporary,
        ...(draft.isTemporary && { temporaryRange: draft.temporaryRange }),
        permissions: draft.resources.flatMap(({ subject, actions }) =>
          actions.map((action) => ({ action, subject: [subject], conditions }))
        ),
        note: draft.note.trim() || undefined
      } as Parameters<typeof createRequest.mutateAsync>[0]);
      saved("Access requested");
      onClose();
    } catch (error) {
      failed("Failed to request access", error);
      setPending(false);
    }
  };

  return (
    <>
      <Sheet open onOpenChange={(open) => !open && requestDiscard()}>
        <SheetContent size="md" pending={pending}>
          <SheetHeader>
            <SheetTitle>请求访问权限</SheetTitle>
          </SheetHeader>
          <SheetBody>
            <form
              id={formId}
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                submit();
              }}
            >
              <Stack gap={16}>
                <Field label="环境">
                  <Combobox
                    label="环境"
                    options={project.environments.map((environment) => ({
                      value: environment.slug,
                      label: environment.name
                    }))}
                    value={draft.environment}
                    placeholder="选择环境"
                    onValueChange={(environment) => {
                      if (environment === draft.environment) return;
                      update({ environment, secretPath: "" }, ["secretPath"]);
                    }}
                  />
                </Field>
                <SecretPathField
                  projectId={project.id}
                  environment={draft.environment}
                  environmentName={environmentName}
                  policyPaths={policyPaths}
                  folderPaths={folderPaths}
                  value={draft.secretPath}
                  requestedPath={requestedPath}
                  pathIssue={pathIssue}
                  error={errors.secretPath}
                  onChange={choosePath}
                />
                <Field label="资源与权限" group error={errors.resources}>
                  <Stack gap={8}>
                    {draft.resources.map((resource, index) => {
                      const config = RESOURCES.find((entry) => entry.subject === resource.subject)!;
                      return (
                        <Card
                          key={resource.subject}
                          variant="framed"
                          size="sm"
                          title={config.label}
                          action={
                            <Button
                              variant="ghost"
                              icon="x"
                              iconOnly
                              aria-label={`移除 ${config.label}`}
                              onClick={() =>
                                update({
                                  resources: draft.resources.filter(
                                    (_, position) => position !== index
                                  )
                                })
                              }
                            />
                          }
                        >
                          <Inline gap={16} role="group" aria-label={`${config.label} 项权限`}>
                            {config.actions.map((action) => (
                              <Tooltip key={action.value} content={action.description}>
                                <span>
                                  <Checkbox
                                    label={action.label}
                                    checked={resource.actions.includes(action.value)}
                                    onChange={(checked) =>
                                      setResourceActions(
                                        index,
                                        checked
                                          ? [...resource.actions, action.value]
                                          : resource.actions.filter(
                                              (value) => value !== action.value
                                            )
                                      )
                                    }
                                  />
                                </span>
                              </Tooltip>
                            ))}
                          </Inline>
                        </Card>
                      );
                    })}
                    {available.length > 0 && (
                      <div>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="outline" icon="plus">
                              添加资源类型
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="start">
                            {available.map((config) => (
                              <DropdownMenuItem
                                key={config.subject}
                                onSelect={() =>
                                  update({
                                    resources: [
                                      ...draft.resources,
                                      { subject: config.subject, actions: [] }
                                    ]
                                  })
                                }
                              >
                                {config.label}
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    )}
                  </Stack>
                </Field>
                <Stack gap={8}>
                  <Checkbox
                    label="使访问权限过期"
                    checked={draft.isTemporary}
                    disabled={Boolean(maxDurationMs)}
                    description={
                      matchedPolicy?.maxTimePeriod
                        ? `策略允许的最长持续时间：${matchedPolicy.maxTimePeriod}`
                        : undefined
                    }
                    onChange={(isTemporary) => update({ isTemporary }, ["temporaryRange"])}
                  />
                  {draft.isTemporary && (
                    <Field
                      label="时长"
                      error={errors.temporaryRange}
                      description={
                        errors.temporaryRange
                          ? undefined
                          : getAccessDurationLabel(true, draft.temporaryRange)
                      }
                    >
                      <DurationInput
                        value={draft.temporaryRange}
                        invalid={Boolean(errors.temporaryRange)}
                        placeholder="1"
                        onChange={(temporaryRange) =>
                          update({ temporaryRange }, ["temporaryRange"])
                        }
                      />
                    </Field>
                  )}
                </Stack>
                <Field label="备注" optional>
                  <Textarea
                    rows={3}
                    maxLength={255}
                    value={draft.note}
                    placeholder="输入此访问请求的理由..."
                    onChange={(event) => update({ note: event.target.value })}
                  />
                </Field>
              </Stack>
            </form>
          </SheetBody>
          <SheetFooter>
            <Button variant="accent" type="submit" form={formId} loading={pending}>
              请求访问权限
            </Button>
            <Button
              variant="outline"
              onClick={requestDiscard}
              disabledReason={pending ? "Wait for the request to send" : undefined}
            >
              取消
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
      <DiscardChangesAlertDialog
        {...discardDialogProps}
        title="放弃访问请求？"
        description="您对此访问请求未保存的更改将丢失。"
      />
    </>
  );
};
