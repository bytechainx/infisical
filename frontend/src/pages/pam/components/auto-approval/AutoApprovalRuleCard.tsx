import { Fragment, ReactNode, useId } from "react";
import {
  InfoIcon,
  Laptop,
  Pencil,
  Plus,
  ShieldAlert,
  Sparkles,
  User as UserIcon,
  Users as UsersIcon,
  X
} from "lucide-react";

import {
  Alert,
  AlertAction,
  AlertDescription,
  Badge,
  Button,
  Combobox,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  IconButton,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { cn } from "@app/components/v3/utils";
import {
  ApprovalPolicyType,
  ApproverType,
  AUTO_APPROVAL_AI_CONSTRAINT,
  AUTO_APPROVAL_AI_SUBJECT,
  AUTO_APPROVAL_DEVICE_POSTURE_CONSTRAINT,
  AUTO_APPROVAL_DEVICE_POSTURE_SUBJECT,
  AUTO_APPROVAL_REQUESTER_SUBJECT,
  AutoApprovalConstraintValue,
  TAutoApprovalCatalog,
  TAutoApprovalCatalogConnection
} from "@app/hooks/api/approvalPolicies";

import { AutoApprovalAiCondition } from "./AutoApprovalAiCondition";
import {
  ASSIGNED_TO_REQUESTER_CONSTRAINT,
  AUTO_APPROVAL_LIMITS,
  findSubject,
  getConditionError,
  getRecordKind,
  getRuleError,
  getSubjectDisplayLabel,
  getMissingRequiredChecks,
  getSubjectsMissingCheck,
  isAiCondition,
  isDevicePostureCondition,
  isRequesterCheck,
  newKey,
  REQUESTER_CHECKS,
  TAutoApprovalDraft,
  TDraftCondition,
  TDraftRule,
  toRequesterCheckValue,
  TRequesterCheckOption,
  TRequesterCheckOptions,
  UNUSED_CONSTRAINT
} from "./autoApprovalDraft";
import { ConnectionIcon, DisabledReason, SectionLabel } from "./AutoApprovalLabels";
import { TAutoApprovalSource } from "./autoApprovalSource";
import { AutoApprovalValuePicker } from "./AutoApprovalValuePicker";

type TSubjectChoice = {
  key: string;
  connectionId: string;
  subject: string;
  label: string;
  via: string;
};

type Props = {
  rule: TDraftRule;
  inputs: TAutoApprovalDraft["inputs"];
  catalog: TAutoApprovalCatalogConnection[];
  ai: TAutoApprovalCatalog["ai"];
  requesterOptions: TRequesterCheckOptions;
  source: TAutoApprovalSource;
  showErrors: boolean;
  onChange: (rule: TDraftRule) => void;
  onRemove: () => void;
  // Creates a connection whose rules check the requester, such as incident.io
  onCreateConnection?: () => void;
};

const getSubjectChoices = (
  inputs: TAutoApprovalDraft["inputs"],
  catalog: TAutoApprovalCatalogConnection[]
): TSubjectChoice[] => {
  const fromInputs = inputs.flatMap(({ connectionId, subject: subjectId }) => {
    const { connection, subject } = findSubject(catalog, connectionId, subjectId);
    if (!connection || !subject) return [];
    return [
      {
        key: `${connectionId}:${subjectId}`,
        connectionId,
        subject: subjectId,
        label: subject.label,
        via: connection.name
      }
    ];
  });

  const fromRequester = catalog.flatMap((connection) =>
    connection.subjects
      .filter((subject) => subject.id === AUTO_APPROVAL_REQUESTER_SUBJECT)
      .map((subject) => ({
        key: `${connection.id}:${subject.id}`,
        connectionId: connection.id,
        subject: subject.id,
        label: subject.label,
        via: connection.name
      }))
  );

  return [...fromInputs, ...fromRequester];
};

const getRequesterIcon = (option: TRequesterCheckOption) =>
  option.kind === ApproverType.Group ? UsersIcon : UserIcon;

const renderRequesterOption = (option: TRequesterCheckOption) => {
  const Icon = getRequesterIcon(option);
  return (
    <div className="flex items-center gap-2.5">
      <Icon className="size-4 shrink-0 text-muted" />
      <div className="min-w-0">
        <p className="truncate">{option.label}</p>
        {option.subtitle && (
          <p className="truncate text-xs leading-4 text-muted">{option.subtitle}</p>
        )}
      </div>
    </div>
  );
};

const renderRequesterValue = (option: TRequesterCheckOption) => {
  const Icon = getRequesterIcon(option);
  return (
    <span className="flex items-center gap-1">
      <Icon className="size-3 shrink-0 text-muted" />
      <span className="truncate">{option.label}</span>
    </span>
  );
};

const ConditionRow = ({
  showConnector,
  condition,
  rule,
  inputs,
  catalog,
  ai,
  requesterOptions,
  source,
  showErrors,
  onChange,
  onRemove
}: {
  showConnector: boolean;
  condition: TDraftCondition;
  rule: TDraftRule;
  inputs: TAutoApprovalDraft["inputs"];
  catalog: TAutoApprovalCatalogConnection[];
  ai: TAutoApprovalCatalog["ai"];
  requesterOptions: TRequesterCheckOptions;
  source: TAutoApprovalSource;
  showErrors: boolean;
  onChange: (condition: TDraftCondition) => void;
  onRemove: () => void;
}) => {
  const error = showErrors ? getConditionError(condition, catalog) : null;

  const renderRow = (header: ReactNode, editor: ReactNode) => (
    <div className="relative flex flex-col gap-1 py-1.5 pr-1.5 pl-2.5">
      {showConnector && (
        <span className="absolute top-0 left-4 -translate-y-1/2 bg-card px-1 text-[10px] leading-none font-medium tracking-wider text-muted uppercase">
          和
        </span>
      )}
      <div className="flex items-start gap-x-3">
        <div className="flex min-h-7 min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
          {header}
        </div>
        <IconButton
          variant="ghost"
          size="xs"
          aria-label="移除条件"
          className="shrink-0 text-muted hover:text-danger"
          onClick={onRemove}
        >
          <X className="size-4" />
        </IconButton>
      </div>
      {editor}
      {error && <p className="px-1.5 text-xs text-danger">{error}</p>}
    </div>
  );

  if (isAiCondition(condition)) {
    return renderRow(
      <>
        <Badge variant="neutral">
          <Sparkles className="size-3.5 text-muted" />
          AI
        </Badge>
        <span className="text-sm text-foreground">批准该请求</span>
        <span className="text-xs text-muted">
          {ai.model ? `使用 ${ai.model}` : "尚未在组织设置中配置 AI 功能"}
        </span>
      </>,
      <AutoApprovalAiCondition
        source={source}
        condition={condition}
        ai={ai}
        isError={Boolean(error)}
        onChange={onChange}
      />
    );
  }

  if (isDevicePostureCondition(condition)) {
    return renderRow(
      <>
        <Badge variant="neutral">
          <Laptop className="size-3.5 text-muted" />
          设备
        </Badge>
        <span className="text-sm text-foreground">通过安全态势检查</span>
        <Tooltip>
          <TooltipTrigger asChild>
            <IconButton variant="ghost" size="xs" aria-label="关于此检查" className="-ml-2">
              <InfoIcon className="text-muted" />
            </IconButton>
          </TooltipTrigger>
          <TooltipContent className="max-w-64">
            使用账户模板的“要求设备状态”策略中的检查。此规则批准的访问仅限于用户计算机上报的序列号。
          </TooltipContent>
        </Tooltip>
      </>,
      !rule.conditions.some(isRequesterCheck) ? (
        <p className="px-1.5 text-xs text-warning">
          知道合规公司设备序列号的用户可能会通过此检查。请添加一个请求者无法控制的条件，例如“请求者为”。
        </p>
      ) : null
    );
  }

  if (isRequesterCheck(condition)) {
    const label =
      REQUESTER_CHECKS.find((candidate) => candidate.id === condition.constraint)?.label ??
      condition.constraint;

    return renderRow(
      <>
        <Badge variant="neutral">
          <UserIcon className="size-3.5 text-muted" />
          请求者
        </Badge>
        <span className="text-sm text-foreground">{label}</span>
        <span className="text-xs text-muted">之一</span>
      </>,
      <div className="pb-1">
        <Combobox
          multiple
          singleLine
          isClearable={false}
          aria-label={`请求人 ${label}`}
          options={requesterOptions}
          value={condition.values.map(
            (value) =>
              requesterOptions.find((option) => option.value === value) ?? {
                value,
                label: value,
                kind: value.startsWith(toRequesterCheckValue(ApproverType.Group, ""))
                  ? ApproverType.Group
                  : ApproverType.User
              }
          )}
          onValueChange={(next) =>
            onChange({ ...condition, values: next.map((option) => option.value) })
          }
          getOptionValue={(option) => option.value}
          getOptionLabel={(option) => option.label}
          getOptionKeywords={(option) => (option.subtitle ? [option.subtitle] : [])}
          renderOption={renderRequesterOption}
          renderValue={renderRequesterValue}
          includeMissingSelectedOptions
          isError={Boolean(error)}
          size="sm"
          placeholder="选择用户或用户组..."
          emptyMessage="没有匹配的用户或用户组。请先在“访问控制”下添加。"
        />
      </div>
    );
  }

  const { connection, subject } = findSubject(catalog, condition.connectionId, condition.subject);
  const subjectLabel = getSubjectDisplayLabel(
    inputs,
    catalog,
    condition.connectionId,
    condition.subject
  );
  const constraint = subject?.constraints.find(
    (candidate) => candidate.id === condition.constraint
  );

  // Other conditions on the same subject narrow this one's options, like statuses for a picked project
  const siblings = Object.fromEntries(
    rule.conditions
      .filter(
        (other) =>
          other.key !== condition.key &&
          other.connectionId === condition.connectionId &&
          other.subject === condition.subject &&
          other.values.length > 0
      )
      .map((other) => [other.constraint, other.values])
  );

  return renderRow(
    <>
      <Badge variant="neutral">
        {connection && <ConnectionIcon app={connection.app} className="size-3.5" />}
        {subjectLabel ?? "不可用记录"}
      </Badge>
      <span className="text-sm text-foreground">{constraint?.label ?? condition.constraint}</span>
      {constraint?.value === AutoApprovalConstraintValue.Many && (
        <span className="text-xs text-muted">之一</span>
      )}
    </>,
    constraint && constraint.value !== AutoApprovalConstraintValue.None && (
      <div className="pb-1">
        <AutoApprovalValuePicker
          source={source}
          connectionId={condition.connectionId}
          subject={condition.subject}
          constraint={constraint}
          values={condition.values}
          siblings={siblings}
          onChange={(values) => onChange({ ...condition, values })}
          isError={Boolean(error)}
        />
      </div>
    )
  );
};

export const AutoApprovalRuleCard = ({
  rule,
  inputs,
  catalog,
  ai,
  requesterOptions,
  source,
  showErrors,
  onChange,
  onRemove,
  onCreateConnection
}: Props) => {
  const nameInputId = useId();
  const choices = getSubjectChoices(inputs, catalog);
  const missingRequiredChecks = getMissingRequiredChecks(rule, catalog);
  const ruleError = showErrors
    ? (getRuleError(rule) ??
      (missingRequiredChecks.length
        ? `Add a ${missingRequiredChecks[0].required.name} check`
        : null))
    : null;
  const missingChecks = [
    ...missingRequiredChecks.map(({ condition, required }) => ({
      condition,
      constraint: required.constraint,
      message: () => `Without a ${required.name} check, this rule ${required.reason}.`,
      action: `Add ${required.name} check`
    })),
    ...getSubjectsMissingCheck(rule, catalog, ASSIGNED_TO_REQUESTER_CONSTRAINT).map(
      (condition) => ({
        condition,
        constraint: ASSIGNED_TO_REQUESTER_CONSTRAINT,
        message: (label: string) => `Anyone could link someone else's ${label}.`,
        action: "Add assignee check"
      })
    ),
    ...getSubjectsMissingCheck(rule, catalog, UNUSED_CONSTRAINT).map((condition) => ({
      condition,
      constraint: UNUSED_CONSTRAINT,
      message: (label: string) => `The same ${label} can be reused for any number of requests.`,
      action: "Add reuse check"
    }))
  ];

  const connectionIdByKind = new Map(
    rule.conditions.map((condition) => [
      getRecordKind(catalog, condition.connectionId, condition.subject),
      condition.connectionId
    ])
  );

  // Each check appears once per rule, and a field kind comes from one connection, so the menu skips both
  const menuGroups = choices
    .filter((choice) => {
      const usedConnectionId = connectionIdByKind.get(
        getRecordKind(catalog, choice.connectionId, choice.subject)
      );
      return !usedConnectionId || usedConnectionId === choice.connectionId;
    })
    .map((choice) => ({
      choice,
      constraints:
        findSubject(catalog, choice.connectionId, choice.subject).subject?.constraints.filter(
          (constraint) =>
            !rule.conditions.some(
              (condition) =>
                condition.connectionId === choice.connectionId &&
                condition.subject === choice.subject &&
                condition.constraint === constraint.id
            )
        ) ?? []
    }))
    .filter((group) => group.constraints.length > 0);

  const canAddAi = !rule.conditions.some(isAiCondition);
  const canAddDevicePosture =
    source.policyType === ApprovalPolicyType.PamAccess &&
    !rule.conditions.some(isDevicePostureCondition);
  const requesterChecks = REQUESTER_CHECKS.filter(
    (constraint) =>
      !rule.conditions.some(
        (condition) => isRequesterCheck(condition) && condition.constraint === constraint.id
      )
  );

  let addConditionBlocker: string | undefined;
  if (rule.conditions.length >= AUTO_APPROVAL_LIMITS.conditions) {
    addConditionBlocker = `A rule can have at most ${AUTO_APPROVAL_LIMITS.conditions} conditions.`;
  } else if (onCreateConnection) {
    addConditionBlocker = undefined;
  } else if (
    choices.length === 0 &&
    !canAddAi &&
    !canAddDevicePosture &&
    requesterChecks.length === 0
  ) {
    addConditionBlocker = "Add a field under Request Form Fields first.";
  } else if (
    menuGroups.length === 0 &&
    !canAddAi &&
    !canAddDevicePosture &&
    requesterChecks.length === 0
  ) {
    addConditionBlocker = "Every available check is already in this rule.";
  }

  const updateCondition = (next: TDraftCondition) =>
    onChange({
      ...rule,
      conditions: rule.conditions.map((condition) =>
        condition.key === next.key ? next : condition
      )
    });

  const addCondition = (condition: Omit<TDraftCondition, "key" | "values">) =>
    onChange({
      ...rule,
      conditions: [...rule.conditions, { key: newKey(), values: [], ...condition }]
    });

  return (
    <div className="rounded-md border border-border">
      <div className="flex items-center gap-3 border-b border-border px-4 py-2.5">
        <label
          htmlFor={nameInputId}
          className="group -mx-1.5 flex min-w-0 flex-1 cursor-text items-center gap-2 rounded-sm px-1.5 py-0.5 focus-within:bg-foreground/5 hover:bg-foreground/5"
        >
          <Pencil className="size-3.5 shrink-0 text-muted group-focus-within:text-foreground group-hover:text-foreground" />
          <input
            id={nameInputId}
            value={rule.name}
            onChange={(e) => onChange({ ...rule, name: e.target.value })}
            placeholder="命名此规则"
            aria-label="规则名称"
            aria-invalid={showErrors && !rule.name.trim()}
            maxLength={128}
            className={cn(
              "min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted",
              showErrors && !rule.name.trim() && "placeholder:text-danger"
            )}
          />
        </label>
        <IconButton
          variant="ghost"
          size="xs"
          aria-label="移除规则"
          className="text-muted hover:text-danger"
          onClick={onRemove}
        >
          <X className="size-4" />
        </IconButton>
      </div>

      <div className="grid grid-cols-[7rem_minmax(0,1fr)] items-baseline gap-x-6 gap-y-5 p-4">
        <SectionLabel>时间</SectionLabel>
        <p className="text-sm text-foreground">请求已提交</p>

        <SectionLabel>条件</SectionLabel>
        <div className="flex flex-col items-start gap-2">
          {rule.conditions.length > 0 && (
            <div className="flex w-full flex-col divide-y divide-border rounded-md border border-border">
              {rule.conditions.map((condition, conditionIndex) => (
                <ConditionRow
                  key={condition.key}
                  showConnector={conditionIndex > 0}
                  condition={condition}
                  rule={rule}
                  inputs={inputs}
                  catalog={catalog}
                  ai={ai}
                  requesterOptions={requesterOptions}
                  source={source}
                  showErrors={showErrors}
                  onChange={updateCondition}
                  onRemove={() =>
                    onChange({
                      ...rule,
                      conditions: rule.conditions.filter(
                        (candidate) => candidate.key !== condition.key
                      )
                    })
                  }
                />
              ))}
            </div>
          )}

          {missingChecks.map(({ condition, constraint, message, action }) => {
            const subjectLabel = getSubjectDisplayLabel(
              inputs,
              catalog,
              condition.connectionId,
              condition.subject
            );
            return (
              <Alert
                key={`${condition.connectionId}:${condition.subject}:${constraint}`}
                variant="warning"
                className="py-1.5"
              >
                <ShieldAlert />
                <AlertDescription className="text-xs">
                  <span>{message(subjectLabel ?? "record")}</span>
                  <AlertAction>
                    <Button
                      type="button"
                      variant="warning"
                      size="xs"
                      className="h-6"
                      onClick={() =>
                        addCondition({
                          connectionId: condition.connectionId,
                          subject: condition.subject,
                          constraint
                        })
                      }
                    >
                      {action}
                    </Button>
                  </AlertAction>
                </AlertDescription>
              </Alert>
            );
          })}

          <DisabledReason reason={addConditionBlocker}>
            <DropdownMenu>
              <DropdownMenuTrigger asChild disabled={Boolean(addConditionBlocker)}>
                <Button type="button" variant="ghost" size="sm">
                  <Plus />
                  添加条件
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                {menuGroups.map(({ choice, constraints }, groupIndex) => (
                  <Fragment key={choice.key}>
                    {groupIndex > 0 && <DropdownMenuSeparator />}
                    {menuGroups.length > 1 && (
                      <DropdownMenuLabel>
                        {choice.label} · {choice.via}
                      </DropdownMenuLabel>
                    )}
                    {constraints.map((constraint) => (
                      <DropdownMenuItem
                        key={constraint.id}
                        onClick={() =>
                          addCondition({
                            connectionId: choice.connectionId,
                            subject: choice.subject,
                            constraint: constraint.id
                          })
                        }
                      >
                        {choice.label} {constraint.label}
                        {constraint.value !== AutoApprovalConstraintValue.None && "..."}
                      </DropdownMenuItem>
                    ))}
                  </Fragment>
                ))}
                {requesterChecks.length > 0 && (
                  <>
                    {menuGroups.length > 0 && <DropdownMenuSeparator />}
                    <DropdownMenuLabel>请求人 · Infisical</DropdownMenuLabel>
                    {requesterChecks.map((constraint) => (
                      <DropdownMenuItem
                        key={constraint.id}
                        onClick={() =>
                          addCondition({
                            connectionId: "",
                            subject: AUTO_APPROVAL_REQUESTER_SUBJECT,
                            constraint: constraint.id
                          })
                        }
                      >
                        请求者 {constraint.label}...
                      </DropdownMenuItem>
                    ))}
                  </>
                )}
                {canAddDevicePosture && (
                  <>
                    {(menuGroups.length > 0 || requesterChecks.length > 0) && (
                      <DropdownMenuSeparator />
                    )}
                    <DropdownMenuLabel>设备</DropdownMenuLabel>
                    <DropdownMenuItem
                      onClick={() =>
                        onChange({
                          ...rule,
                          conditions: [
                            ...rule.conditions,
                            {
                              key: newKey(),
                              connectionId: "",
                              subject: AUTO_APPROVAL_DEVICE_POSTURE_SUBJECT,
                              constraint: AUTO_APPROVAL_DEVICE_POSTURE_CONSTRAINT,
                              values: []
                            }
                          ]
                        })
                      }
                    >
                      <Laptop className="text-muted" />
                      设备通过态势检查
                    </DropdownMenuItem>
                  </>
                )}
                {canAddAi && (
                  <>
                    {(menuGroups.length > 0 ||
                      requesterChecks.length > 0 ||
                      canAddDevicePosture) && <DropdownMenuSeparator />}
                    <DropdownMenuLabel>AI</DropdownMenuLabel>
                    <DropdownMenuItem
                      isDisabled={!ai.model}
                      onClick={() =>
                        onChange({
                          ...rule,
                          conditions: [
                            ...rule.conditions,
                            {
                              key: newKey(),
                              connectionId: "",
                              subject: AUTO_APPROVAL_AI_SUBJECT,
                              constraint: AUTO_APPROVAL_AI_CONSTRAINT,
                              values: [],
                              prompt: "",
                              contextConnectionIds: []
                            }
                          ]
                        })
                      }
                    >
                      <Sparkles className="text-info" />
                      AI 批准该请求
                    </DropdownMenuItem>
                    {!ai.model && (
                      <p className="max-w-64 px-2 pb-1.5 text-xs text-muted">
                        请先在“组织设置 &amp;gt; 常规”下设置 AI 功能。
                      </p>
                    )}
                  </>
                )}
                {onCreateConnection && (
                  <>
                    {(menuGroups.length > 0 ||
                      requesterChecks.length > 0 ||
                      canAddAi ||
                      canAddDevicePosture) && <DropdownMenuSeparator />}
                    <DropdownMenuItem onClick={onCreateConnection}>
                      <Plus />
                      创建应用连接
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </DisabledReason>

          {ruleError && <p className="text-xs text-danger">{ruleError}</p>}
        </div>

        <SectionLabel>然后</SectionLabel>
        <p className="text-sm text-foreground">自动批准</p>
      </div>
    </div>
  );
};
