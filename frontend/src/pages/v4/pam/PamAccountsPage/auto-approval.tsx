import { type Dispatch, Fragment, type SetStateAction, useState } from "react";
import { Alert, AlertAction, AlertDescription } from "@infisical/cipher/ui/alert";
import { Badge, BadgeGroup } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Card } from "@infisical/cipher/ui/card";
import { Combobox } from "@infisical/cipher/ui/combobox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Field } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Item } from "@infisical/cipher/ui/item";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { MultiSelect, type MultiSelectOption } from "@infisical/cipher/ui/multi-select";
import { Skeleton } from "@infisical/cipher/ui/skeleton";
import { Heading, Meta, SmallText, StatusText, Text } from "@infisical/cipher/ui/text";
import { Textarea } from "@infisical/cipher/ui/textarea";

import { APP_CONNECTION_MAP } from "@app/helpers/appConnections";
import type { AppConnection } from "@app/hooks/api/appConnections/enums";
import {
  AUTO_APPROVAL_REQUESTER_CONSTRAINT,
  AUTO_APPROVAL_REQUESTER_SUBJECT,
  AutoApprovalConstraintValue,
  type TAutoApprovalCatalog,
  type TAutoApprovalCatalogConnection,
  type TAutoApprovalCatalogConstraint
} from "@app/hooks/api/approvalPolicies";
import type { TGetAutoApprovalCatalogDTO } from "@app/hooks/api/approvalPolicies/types";

import { useOrgConnectionCreateAction } from "../../components/connection-create-action";
import { ProviderIcon } from "../../components/provider-icon";
import { providerMedia } from "../../components/provider-label";
import { useV4Adapter } from "../../data/adapters";
import { CONNECTION_PRESETS } from "../../data/integrations/connection-presets";
import {
  aiConditionError,
  ASSIGNED_TO_REQUESTER_CONSTRAINT,
  AUTO_APPROVAL_LIMITS,
  builtInConditionLabel,
  conditionError,
  defaultRuleConditions,
  findSubject,
  inputRemovalBlocker,
  isRequesterSubject,
  missingRequiredChecks,
  newKey,
  recordKind,
  ruleError,
  subjectDisplayLabel,
  subjectsMissingCheck,
  type TAutoApprovalDraft,
  type TBuiltInCondition,
  type TDraftAiCondition,
  type TDraftCondition,
  type TDraftRule,
  UNUSED_CONSTRAINT
} from "./auto-approval-draft";

import css from "./auto-approval.module.css";

type Scope = TGetAutoApprovalCatalogDTO;
type TAi = TAutoApprovalCatalog["ai"];

const NO_AI: TAi = { model: null, contextApps: [], contextConnections: [] };
const NO_AI_MODEL = "Needs an AI model. Choose one under Model selection in Settings > General.";

const ConnectionIcon = ({ app }: { app: string }) => {
  const details = APP_CONNECTION_MAP[app as AppConnection];
  return details ? <ProviderIcon icon={details.image} alt={details.name} size="sm" /> : null;
};

const ValuePicker = ({
  scope,
  connectionId,
  subject,
  constraint,
  values,
  siblings,
  invalid,
  onChange
}: {
  scope: Scope;
  connectionId: string;
  subject: string;
  constraint: TAutoApprovalCatalogConstraint;
  values: string[];
  siblings: Record<string, string[]>;
  invalid: boolean;
  onChange: (values: string[]) => void;
}) => {
  const [search, setSearch] = useState("");
  const isMany = constraint.value === AutoApprovalConstraintValue.Many;
  const pamAccess = useV4Adapter("pamAccess");
  const {
    data: fetched = [],
    isPending,
    error: optionsError
  } = pamAccess.useAutoApprovalOptions(
    {
      ...scope,
      connectionId,
      subject,
      constraint: constraint.id,
      search: isMany ? undefined : search.trim(),
      siblings
    },
    constraint.hasOptions
  );
  const unlabelled = values.filter((value) => !fetched.some((option) => option.value === value));
  const { data: saved = [] } = pamAccess.useAutoApprovalOptions(
    {
      ...scope,
      connectionId,
      subject,
      constraint: constraint.id,
      siblings,
      selected: unlabelled
    },
    constraint.hasOptions && !isPending && fetched.length > 0 && unlabelled.length > 0
  );
  const options = [
    ...fetched,
    ...unlabelled.map(
      (value) => saved.find((option) => option.value === value) ?? { value, label: value }
    )
  ];
  const create = (input: string) => {
    const value = input.trim();
    if (!value || values.includes(value)) return;
    onChange(isMany ? [...values, value] : [value]);
  };

  if (isMany)
    return (
      <MultiSelect
        label={constraint.label}
        size="sm"
        searchable
        invalid={invalid}
        options={options}
        value={values}
        onChange={onChange}
        onCreate={create}
        createLabel={(query) => `Use "${query.trim()}"`}
        placeholder="选择值..."
      />
    );

  return (
    <Combobox
      label={constraint.label}
      invalid={invalid}
      options={options}
      value={values[0] ?? ""}
      onChange={(value) => onChange(value ? [value] : [])}
      onSearch={setSearch}
      loading={constraint.hasOptions && isPending}
      onCreate={create}
      createLabel={(query) => `Use "${query.trim()}"`}
      emptyText={
        optionsError
          ? "无法加载值。请改为手动输入。"
          : "无匹配项。请输入一个值以使用。"
      }
      placeholder="选择一个值..."
    />
  );
};

const ConditionRow = ({
  condition,
  rule,
  inputs,
  catalog,
  scope,
  showErrors,
  onChange,
  onRemove
}: {
  condition: TDraftCondition;
  rule: TDraftRule;
  inputs: TAutoApprovalDraft["inputs"];
  catalog: TAutoApprovalCatalogConnection[];
  scope: Scope;
  showErrors: boolean;
  onChange: (condition: TDraftCondition) => void;
  onRemove: () => void;
}) => {
  const { connection, subject } = findSubject(catalog, condition.connectionId, condition.subject);
  const constraint = subject?.constraints.find(({ id }) => id === condition.constraint);
  const error = showErrors ? conditionError(condition, catalog) : null;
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

  return (
    <Item
      variant="outline"
      size="sm"
      truncate={false}
      title={
        <Inline gap={8} align="center">
          <BadgeGroup wrap>
            <Badge tone="soft">
              {connection && <ConnectionIcon app={connection.app} />}
              {subjectDisplayLabel(inputs, catalog, condition.connectionId, condition.subject) ??
                "不可用记录"}
            </Badge>
          </BadgeGroup>
          <span>{constraint?.label ?? condition.constraint}</span>
          {constraint?.value === AutoApprovalConstraintValue.Many && (
            <Meta mono={false}>之一</Meta>
          )}
        </Inline>
      }
      error={error ?? undefined}
      actions={
        <Button
          variant="ghost"
          size="icon-xs"
          icon="x"
          iconOnly
          aria-label="移除条件"
          onClick={onRemove}
        />
      }
    >
      {constraint && constraint.value !== AutoApprovalConstraintValue.None && (
        <ValuePicker
          scope={scope}
          connectionId={condition.connectionId}
          subject={condition.subject}
          constraint={constraint}
          values={condition.values}
          siblings={siblings}
          invalid={Boolean(error)}
          onChange={(values) => onChange({ ...condition, values })}
        />
      )}
    </Item>
  );
};

const AiConditionRow = ({
  condition,
  ai,
  showErrors,
  onChange,
  onRemove,
  onCatalogChange
}: {
  condition: TDraftAiCondition;
  ai: TAi;
  showErrors: boolean;
  onChange: (condition: TDraftAiCondition) => void;
  onRemove: () => void;
  onCatalogChange: () => void;
}) => {
  const error = showErrors ? aiConditionError(condition) : null;
  const selected = condition.contextConnectionIds;
  const selectedIds = new Set(selected);
  const atLimit = selected.length >= AUTO_APPROVAL_LIMITS.aiContextConnections;
  const create = useOrgConnectionCreateAction({
    app: ai.contextApps.length === 1 && !atLimit ? (ai.contextApps[0] as AppConnection) : undefined,
    onCreated: (connection) => {
      onChange({ ...condition, contextConnectionIds: [...selected, connection.id] });
      onCatalogChange();
    }
  });
  const contextConnections = [
    ...ai.contextConnections,
    ...create.created.filter(({ id }) => !ai.contextConnections.some((entry) => entry.id === id))
  ];
  const availableIds = new Set(contextConnections.map(({ id }) => id));
  const options = [
    ...contextConnections.map((connection) => ({
      value: connection.id,
      label: connection.name,
      meta: APP_CONNECTION_MAP[connection.app as AppConnection]?.name ?? connection.app,
      media: providerMedia("app-connection", connection.app as AppConnection),
      disabled: atLimit && !selectedIds.has(connection.id)
    })),
    ...selected
      .filter((id) => !availableIds.has(id))
      .map((id) => ({
        value: id,
        label: "连接不可用",
        description: "您可能无权访问它。"
      }))
  ];

  return (
    <Item
      variant="outline"
      size="sm"
      truncate={false}
      title={
        <Inline gap={8} align="center">
          <Badge tone="soft" icon="sparkles">
            AI
          </Badge>
          <span>批准该请求</span>
          {ai.model ? (
            <Meta mono={false}>使用 {ai.model}</Meta>
          ) : (
            <StatusText tone="warn" icon="alert">
              暂无 AI 模型。请在“设置 &amp;gt; 常规”中的“模型选择”下选择一个。
            </StatusText>
          )}
        </Inline>
      }
      actions={
        <Button
          variant="ghost"
          size="icon-xs"
          icon="x"
          iconOnly
          aria-label="移除 AI 条件"
          onClick={onRemove}
        />
      }
    >
      <Stack gap={12}>
        <Field label="说明" wide error={error ?? undefined}>
          <Textarea
            rows={3}
            maxLength={AUTO_APPROVAL_LIMITS.aiPromptLength}
            aria-invalid={Boolean(error)}
            placeholder="如果关联工单是分配给请求者的未关闭事件，则自动批准。"
            value={condition.prompt}
            onChange={(event) => onChange({ ...condition, prompt: event.target.value })}
          />
        </Field>
        <Field
          wide
          label="附加上下文"
          description="AI 还可以读取您请求表单字段所使用的连接。"
        >
          <MultiSelect
            label="附加上下文"
            size="sm"
            searchable
            quickActions={false}
            options={options}
            value={selected}
            onChange={(value) =>
              onChange({
                ...condition,
                contextConnectionIds: value.slice(0, AUTO_APPROVAL_LIMITS.aiContextConnections)
              })
            }
            placeholder="AI 可读取的连接..."
            footer={create.footer}
          />
          {create.sheet}
        </Field>
        <Alert tone="warn">
          请求人填写原因和表单字段，并可能尝试借此向 AI 发送指令。请在此规则中保留受理人和复用检查。
        </Alert>
      </Stack>
    </Item>
  );
};

const RequesterRow = ({
  condition,
  options,
  showErrors,
  onChange,
  onRemove
}: {
  condition: TBuiltInCondition;
  options: MultiSelectOption[];
  showErrors: boolean;
  onChange: (condition: TBuiltInCondition) => void;
  onRemove: () => void;
}) => {
  const known = new Set(options.map(({ value }) => value));
  let error: string | null = null;
  if (condition.values.length > AUTO_APPROVAL_LIMITS.values)
    error = `Choose at most ${AUTO_APPROVAL_LIMITS.values} users or groups`;
  else if (showErrors && condition.values.length === 0) error = "Choose at least one user or group";
  return (
    <Item
      variant="outline"
      size="sm"
      truncate={false}
      title={
        <Inline gap={8} align="center">
          <Badge tone="soft">
            <Icon name="user" />
            请求者
          </Badge>
          <span>是以下之一</span>
        </Inline>
      }
      error={error ?? undefined}
      actions={
        <Button
          variant="ghost"
          size="icon-xs"
          icon="x"
          iconOnly
          aria-label="移除条件"
          onClick={onRemove}
        />
      }
    >
      <MultiSelect
        label="允许的请求者"
        size="sm"
        searchable
        invalid={Boolean(error)}
        options={[
          ...options,
          ...condition.values
            .filter((value) => !known.has(value))
            .map((value) => ({ value, label: value, description: "不在此项目中" }))
        ]}
        value={condition.values}
        onChange={(values) => onChange({ ...condition, values })}
        placeholder="选择用户或用户组..."
      />
    </Item>
  );
};

const RuleCard = ({
  rule,
  inputs,
  catalog,
  ai,
  scope,
  showErrors,
  requesterOptions,
  onChange,
  onRemove,
  onCatalogChange
}: {
  rule: TDraftRule;
  inputs: TAutoApprovalDraft["inputs"];
  catalog: TAutoApprovalCatalogConnection[];
  ai: TAi;
  scope: Scope;
  showErrors: boolean;
  requesterOptions?: MultiSelectOption[];
  onChange: (rule: TDraftRule) => void;
  onRemove: () => void;
  onCatalogChange: () => void;
}) => {
  const choices = [
    ...inputs.flatMap(({ connectionId, subject: subjectId }) => {
      const { connection, subject } = findSubject(catalog, connectionId, subjectId);
      return connection && subject
        ? [{ connectionId, subject: subjectId, label: subject.label, via: connection.name }]
        : [];
    }),
    ...catalog.flatMap((connection) =>
      connection.subjects
        .filter(({ id }) => id === AUTO_APPROVAL_REQUESTER_SUBJECT)
        .map((subject) => ({
          connectionId: connection.id,
          subject: subject.id,
          label: subject.label,
          via: connection.name
        }))
    )
  ];
  const requiredChecks = missingRequiredChecks(rule, catalog);
  const error = showErrors
    ? (ruleError(rule) ??
      (requiredChecks.length ? `Add a ${requiredChecks[0].required.name} check` : null))
    : null;
  const missingChecks = [
    ...requiredChecks.map(({ condition, required }) => ({
      condition,
      constraint: required.constraint,
      message: () => `Without a ${required.name} check, this rule ${required.reason}.`,
      action: `Add ${required.name} check`
    })),
    ...subjectsMissingCheck(rule, catalog, ASSIGNED_TO_REQUESTER_CONSTRAINT).map((condition) => ({
      condition,
      constraint: ASSIGNED_TO_REQUESTER_CONSTRAINT,
      message: (label: string) => `Anyone could link someone else's ${label}.`,
      action: "Add assignee check"
    })),
    ...subjectsMissingCheck(rule, catalog, UNUSED_CONSTRAINT).map((condition) => ({
      condition,
      constraint: UNUSED_CONSTRAINT,
      message: (label: string) => `The same ${label} can be reused for any number of requests.`,
      action: "Add reuse check"
    }))
  ];
  const connectionByKind = new Map(
    rule.conditions.map((condition) => [
      recordKind(catalog, condition.connectionId, condition.subject),
      condition.connectionId
    ])
  );
  const menuGroups = choices
    .filter((choice) => {
      const used = connectionByKind.get(recordKind(catalog, choice.connectionId, choice.subject));
      return !used || used === choice.connectionId;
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
    .filter(({ constraints }) => constraints.length > 0);

  const aiConditions = rule.aiConditions ?? [];
  const conditionCount =
    rule.conditions.length + aiConditions.length + (rule.builtInConditions?.length ?? 0);
  const canAddAi = aiConditions.length === 0;
  const builtInConditions = rule.builtInConditions ?? [];
  const canAddRequester =
    Boolean(requesterOptions) &&
    !builtInConditions.some(({ subject }) => isRequesterSubject(subject));

  let addBlocker: string | undefined;
  if (conditionCount >= AUTO_APPROVAL_LIMITS.conditions)
    addBlocker = `A rule can have at most ${AUTO_APPROVAL_LIMITS.conditions} conditions`;
  else if (choices.length === 0 && !canAddAi && !canAddRequester)
    addBlocker = "Add a request form field first";
  else if (menuGroups.length === 0 && !canAddAi && !canAddRequester)
    addBlocker = "Every available check is already in this rule";

  const addCondition = (condition: Omit<TDraftCondition, "key" | "values">) =>
    onChange({
      ...rule,
      conditions: [...rule.conditions, { key: newKey(), values: [], ...condition }]
    });

  return (
    <Card
      variant="framed"
      size="sm"
      title={
        <Input
          size="sm"
          aria-label="规则名称"
          placeholder="命名此规则"
          maxLength={128}
          invalid={showErrors && !rule.name.trim()}
          value={rule.name}
          onChange={(event) => onChange({ ...rule, name: event.target.value })}
        />
      }
      action={
        <Button
          variant="ghost"
          size="icon-xs"
          icon="trash"
          iconOnly
          aria-label="移除规则"
          onClick={onRemove}
        />
      }
    >
      <dl className={css.clauses}>
        <div className={css.clause}>
          <dt className={css.label}>时间</dt>
          <dd className={css.value}>
            <Text>请求已提交</Text>
          </dd>
        </div>
        <div className={css.clause}>
          <dt className={css.label}>条件</dt>
          <dd className={css.value}>
            <Stack gap={12}>
              {conditionCount > 0 && (
                <Stack gap={4}>
                  {rule.conditions.map((condition, index) => (
                    <Fragment key={condition.key}>
                      {index > 0 && <Meta mono={false}>和</Meta>}
                      <ConditionRow
                        condition={condition}
                        rule={rule}
                        inputs={inputs}
                        catalog={catalog}
                        scope={scope}
                        showErrors={showErrors}
                        onChange={(next) =>
                          onChange({
                            ...rule,
                            conditions: rule.conditions.map((entry) =>
                              entry.key === next.key ? next : entry
                            )
                          })
                        }
                        onRemove={() =>
                          onChange({
                            ...rule,
                            conditions: rule.conditions.filter(({ key }) => key !== condition.key)
                          })
                        }
                      />
                    </Fragment>
                  ))}
                  {aiConditions.map((condition) => (
                    <Fragment key={condition.key}>
                      {rule.conditions.length > 0 && <Meta mono={false}>和</Meta>}
                      <AiConditionRow
                        condition={condition}
                        ai={ai}
                        showErrors={showErrors}
                        onCatalogChange={onCatalogChange}
                        onChange={(next) =>
                          onChange({
                            ...rule,
                            aiConditions: aiConditions.map((entry) =>
                              entry.key === next.key ? next : entry
                            )
                          })
                        }
                        onRemove={() =>
                          onChange({
                            ...rule,
                            aiConditions: aiConditions.filter(({ key }) => key !== condition.key)
                          })
                        }
                      />
                    </Fragment>
                  ))}
                  {(rule.builtInConditions ?? []).map((condition, index) => (
                    <Fragment key={condition.key}>
                      {index + rule.conditions.length + aiConditions.length > 0 && (
                        <Meta mono={false}>和</Meta>
                      )}
                      {requesterOptions && isRequesterSubject(condition.subject) ? (
                        <RequesterRow
                          condition={condition}
                          options={requesterOptions}
                          showErrors={showErrors}
                          onChange={(next) =>
                            onChange({
                              ...rule,
                              builtInConditions: builtInConditions.map((entry) =>
                                entry.key === next.key ? next : entry
                              )
                            })
                          }
                          onRemove={() =>
                            onChange({
                              ...rule,
                              builtInConditions: builtInConditions.filter(
                                ({ key }) => key !== condition.key
                              )
                            })
                          }
                        />
                      ) : (
                        <Meta mono={false}>{builtInConditionLabel(condition)}</Meta>
                      )}
                    </Fragment>
                  ))}
                </Stack>
              )}
              {missingChecks.map(({ condition, constraint, message, action }) => (
                <Alert
                  key={`${condition.connectionId}:${condition.subject}:${constraint}`}
                  tone="warn"
                >
                  <Icon name="alert" />
                  <AlertDescription>
                    {message(
                      subjectDisplayLabel(
                        inputs,
                        catalog,
                        condition.connectionId,
                        condition.subject
                      ) ?? "record"
                    )}
                  </AlertDescription>
                  <AlertAction>
                    <Button
                      variant="outline"
                      size="xs"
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
                </Alert>
              ))}
              <Inline gap={12} align="center">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild disabled={Boolean(addBlocker)}>
                    <Button variant="outline" size="sm" icon="plus" disabledReason={addBlocker}>
                      添加条件
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                    {menuGroups.map(({ choice, constraints }, index) => (
                      <div key={`${choice.connectionId}:${choice.subject}`}>
                        {index > 0 && <DropdownMenuSeparator />}
                        {menuGroups.length > 1 && (
                          <DropdownMenuLabel>
                            {choice.label} 来自 {choice.via}
                          </DropdownMenuLabel>
                        )}
                        {constraints.map((constraint) => (
                          <DropdownMenuItem
                            key={constraint.id}
                            onSelect={() =>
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
                      </div>
                    ))}
                    {canAddRequester && (
                      <>
                        {menuGroups.length > 0 && <DropdownMenuSeparator />}
                        {menuGroups.length > 0 && <DropdownMenuLabel>请求者</DropdownMenuLabel>}
                        <DropdownMenuItem
                          onSelect={() =>
                            onChange({
                              ...rule,
                              builtInConditions: [
                                ...builtInConditions,
                                {
                                  key: newKey(),
                                  subject: AUTO_APPROVAL_REQUESTER_SUBJECT,
                                  constraint: AUTO_APPROVAL_REQUESTER_CONSTRAINT,
                                  values: []
                                }
                              ]
                            })
                          }
                        >
                          <Icon name="user" />
                          请求人是以下之一...
                        </DropdownMenuItem>
                      </>
                    )}
                    {canAddAi && (
                      <>
                        {(menuGroups.length > 0 || canAddRequester) && <DropdownMenuSeparator />}
                        {(menuGroups.length > 0 || canAddRequester) && (
                          <DropdownMenuLabel>AI</DropdownMenuLabel>
                        )}
                        <DropdownMenuItem
                          disabledReason={ai.model ? undefined : NO_AI_MODEL}
                          onSelect={() =>
                            onChange({
                              ...rule,
                              aiConditions: [
                                { key: newKey(), prompt: "", contextConnectionIds: [] }
                              ]
                            })
                          }
                        >
                          <Icon name="sparkles" />
                          AI 正在批准请求...
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
                {error && (
                  <StatusText tone="bad" icon="alert-c">
                    {error}
                  </StatusText>
                )}
              </Inline>
            </Stack>
          </dd>
        </div>
        <div className={css.clause}>
          <dt className={css.label}>然后</dt>
          <dd className={css.value}>
            <Text>自动批准</Text>
          </dd>
        </div>
      </dl>
    </Card>
  );
};

const RulesSection = ({
  draft,
  catalog,
  ai,
  scope,
  showErrors,
  hasApprovers,
  requesterOptions,
  onChange,
  onCatalogChange
}: {
  draft: TAutoApprovalDraft;
  catalog: TAutoApprovalCatalogConnection[];
  ai: TAi;
  scope: Scope;
  showErrors: boolean;
  hasApprovers: boolean;
  requesterOptions?: MultiSelectOption[];
  onChange: (draft: TAutoApprovalDraft) => void;
  onCatalogChange: () => void;
}) => {
  const ruleLimitReached = draft.rules.length >= AUTO_APPROVAL_LIMITS.rules;
  return (
    <Stack gap={12}>
      <Inline gap={12} justify="between" align="center" wrap={false}>
        <Heading level={4} size="subsection">
          规则
        </Heading>
        <Button
          variant="outline"
          size="sm"
          icon="plus"
          disabledReason={
            ruleLimitReached ? `You can add at most ${AUTO_APPROVAL_LIMITS.rules} rules` : undefined
          }
          onClick={() =>
            onChange({
              ...draft,
              rules: [
                ...draft.rules,
                {
                  key: newKey(),
                  name: `Rule ${draft.rules.length + 1}`,
                  conditions: defaultRuleConditions(draft.inputs, catalog)
                }
              ]
            })
          }
        >
          添加规则
        </Button>
      </Inline>
      {!hasApprovers && draft.rules.length > 0 && (
        <Alert
          tone="warn"
          title="此文件夹没有审批人。未通过规则的请求将被立即拒绝。"
        />
      )}
      {draft.rules.length === 0 ? (
        <SmallText muted>暂无规则。所有请求均需等待审批人审批。</SmallText>
      ) : (
        draft.rules.map((rule, index) => (
          <Stack key={rule.key} gap={8}>
            {index > 0 && <Meta mono={false}>或</Meta>}
            <RuleCard
              rule={rule}
              inputs={draft.inputs}
              catalog={catalog}
              ai={ai}
              scope={scope}
              showErrors={showErrors}
              requesterOptions={requesterOptions}
              onCatalogChange={onCatalogChange}
              onChange={(next) =>
                onChange({
                  ...draft,
                  rules: draft.rules.map((entry) => (entry.key === next.key ? next : entry))
                })
              }
              onRemove={() =>
                onChange({ ...draft, rules: draft.rules.filter(({ key }) => key !== rule.key) })
              }
            />
          </Stack>
        ))
      )}
    </Stack>
  );
};

const InputRow = ({
  input,
  catalog,
  removeBlocker,
  onRemove
}: {
  input: TAutoApprovalDraft["inputs"][number];
  catalog: TAutoApprovalCatalogConnection[];
  removeBlocker?: string;
  onRemove: () => void;
}) => {
  const { connection, subject } = findSubject(catalog, input.connectionId, input.subject);
  return (
    <Item
      variant="outline"
      size="sm"
      media={connection && <ConnectionIcon app={connection.app} />}
      title={subject?.input?.label ?? input.subject}
      description={connection?.name ?? "连接不可用。您可能没有访问权限。"}
      badge={<Badge tone="outline">可选</Badge>}
      actions={
        <Button
          variant="ghost"
          size="icon-xs"
          icon="x"
          iconOnly
          aria-label="移除字段"
          disabledReason={removeBlocker}
          onClick={onRemove}
        />
      }
    />
  );
};

const InputList = ({
  inputs,
  rules,
  catalog,
  hasAiModel,
  onRemove
}: {
  inputs: TAutoApprovalDraft["inputs"];
  rules: TAutoApprovalDraft["rules"];
  catalog: TAutoApprovalCatalogConnection[];
  hasAiModel: boolean;
  onRemove: (connectionId: string, subject: string) => void;
}) => {
  if (inputs.length === 0)
    return (
      <SmallText muted>
        {hasAiModel
          ? "暂无字段。在添加字段之前，规则只能使用 AI。"
          : "暂无字段。在添加字段之前，规则没有可检查的内容。"}
      </SmallText>
    );
  return inputs.map((input) => (
    <InputRow
      key={`${input.connectionId}:${input.subject}`}
      input={input}
      catalog={catalog}
      removeBlocker={inputRemovalBlocker(rules, input.connectionId, input.subject)}
      onRemove={() => onRemove(input.connectionId, input.subject)}
    />
  ));
};

type AutoApprovalEditorProps = {
  scope: Scope;
  draft: TAutoApprovalDraft;
  onChange: Dispatch<SetStateAction<TAutoApprovalDraft>>;
  showErrors: boolean;
  hasApprovers: boolean;
  requesterOptions?: MultiSelectOption[];
};

export const AutoApprovalEditor = ({
  scope,
  draft,
  onChange,
  showErrors,
  hasApprovers,
  requesterOptions
}: AutoApprovalEditorProps) => {
  const { data, isPending, error, refetch } =
    useV4Adapter("pamAccess").useAutoApprovalCatalog(scope);
  const catalog = data?.connections ?? [];
  const ai = data?.ai ?? NO_AI;

  const addFieldForConnection = async (connectionId: string) => {
    const latestCatalog = await refetch();
    const created = latestCatalog?.connections.find(({ id }) => id === connectionId);
    const subject = created?.subjects.find(({ input }) => input);
    if (!created || !subject) return;
    onChange((latest) =>
      latest.inputs.length >= AUTO_APPROVAL_LIMITS.inputs ||
      latest.inputs.some(
        (input) => input.connectionId === created.id && input.subject === subject.id
      )
        ? latest
        : {
            ...latest,
            inputs: [...latest.inputs, { connectionId: created.id, subject: subject.id }]
          }
    );
  };

  const availableInputs = catalog.flatMap((connection) =>
    connection.subjects
      .filter(
        (subject) =>
          subject.input &&
          !draft.inputs.some(
            (input) => input.connectionId === connection.id && input.subject === subject.id
          )
      )
      .map((subject) => ({
        value: `${connection.id}:${subject.id}`,
        label: subject.input?.label ?? subject.label,
        meta: connection.name
      }))
  );

  const removeInput = (connectionId: string, subject: string) =>
    onChange({
      ...draft,
      inputs: draft.inputs.filter(
        (input) => !(input.connectionId === connectionId && input.subject === subject)
      )
    });

  const inputLimitReached = draft.inputs.length >= AUTO_APPROVAL_LIMITS.inputs;
  const createField = useOrgConnectionCreateAction({
    app: inputLimitReached
      ? undefined
      : (data?.fieldApps ?? []).filter((app) => CONNECTION_PRESETS[app as AppConnection]),
    onCreated: (connection) => addFieldForConnection(connection.id)
  });

  let body = <Skeleton height={96} />;
  if (!isPending && error)
    body = (
      <EmptyState
        size="sm"
        icon="alert"
        title="无法加载可用于自动审批的应用连接"
        actions={
          <Button variant="outline" onClick={() => refetch()}>
            重试
          </Button>
        }
      />
    );
  if (!isPending && !error)
    body = (
      <Stack gap={24}>
        <Stack gap={12}>
          <Inline gap={12} justify="between" align="center">
            <Stack gap={2}>
              <Heading level={4} size="subsection">
                请求表单字段
              </Heading>
              <SmallText muted>请求表单上可供规则检查的可选字段。</SmallText>
            </Stack>
            <Combobox
              label="添加请求表单字段"
              width="sm"
              align="end"
              options={availableInputs}
              value=""
              disabled={inputLimitReached}
              footer={createField.footer}
              emptyText={
                catalog.length === 0
                  ? "尚无支持自动审批的应用连接"
                  : "所有可用字段均已添加"
              }
              placeholder={
                inputLimitReached ? `最多 ${AUTO_APPROVAL_LIMITS.inputs} 个字段` : "添加字段"
              }
              onChange={(value) => {
                const [connectionId, subject] = value.split(":");
                if (connectionId && subject)
                  onChange({ ...draft, inputs: [...draft.inputs, { connectionId, subject }] });
              }}
            />
          </Inline>
          <InputList
            inputs={draft.inputs}
            rules={draft.rules}
            catalog={catalog}
            hasAiModel={Boolean(ai.model)}
            onRemove={removeInput}
          />
        </Stack>
        <RulesSection
          draft={draft}
          catalog={catalog}
          ai={ai}
          scope={scope}
          showErrors={showErrors}
          hasApprovers={hasApprovers}
          requesterOptions={requesterOptions}
          onChange={onChange}
          onCatalogChange={() => refetch()}
        />
      </Stack>
    );

  return (
    <>
      {body}
      {createField.sheet}
    </>
  );
};

export const AutoApprovalCard = (props: AutoApprovalEditorProps) => (
  <Card
    title="自动审批"
    description="当账户模板允许自动审批时，通过规则的请求将自动批准。其余请求将等待下方的审批人处理。"
  >
    <AutoApprovalEditor {...props} />
  </Card>
);
