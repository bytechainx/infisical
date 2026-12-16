import { useMemo, useState } from "react";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Card } from "@infisical/cipher/ui/card";
import { Combobox } from "@infisical/cipher/ui/combobox";
import {
  DataTable,
  type DataTableColumn,
  type DataTableRowActions
} from "@infisical/cipher/ui/data-table";
import { DropdownMenuItem, DropdownMenuSeparator } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Field } from "@infisical/cipher/ui/field";
import { FloatingActionBar } from "@infisical/cipher/ui/floating-action-bar";
import { Icon } from "@infisical/cipher/ui/icon";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { RowButton } from "@infisical/cipher/ui/row-link";
import { Select } from "@infisical/cipher/ui/select";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from "@infisical/cipher/ui/sheet";
import { Meta } from "@infisical/cipher/ui/text";
import { Tooltip } from "@infisical/cipher/ui/tooltip";

import type { TProjectPermission } from "@app/hooks/api/roles/types";

import { Gate, ListToolbar, Muted } from "../ui";
import { AccessTreeSheet } from "./access-tree-sheet";
import type { PermissionSubject } from "./catalog";
import { ConditionsFields } from "./conditions";
import {
  emptyRule,
  type PermissionErrors,
  type RolePermissions,
  type RoleScope,
  type Rule,
  projectToApi,
  ruleId,
  validatePermissions
} from "./permissions-model";
import { VISUALIZABLE, visibleActions } from "./policies";
import { actionsText, conditionsText } from "./rule-summary";

import styles from "./roles.module.css";

export type RuleTableProps = {
  scope: RoleScope;
  draft: RolePermissions;
  subjects: readonly PermissionSubject[];
  editable: boolean;
  reason: string;
  errors?: PermissionErrors;
  onChange: (next: RolePermissions) => void;
  references: { environments?: readonly string[]; tags?: readonly string[] };
  visualizeProjectId?: string;
};

type Row = { key: string; config: PermissionSubject; index: number; rule: Rule };
type Editing = { subject?: string; index?: number; rule: Rule };

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

const VisualizeAccess = ({
  projectId,
  config,
  permissions
}: {
  projectId?: string;
  config?: PermissionSubject;
  permissions: () => TProjectPermission[];
}) => {
  const [open, setOpen] = useState(false);
  if (!projectId || !config || !VISUALIZABLE.includes(config.subject)) return <span />;
  return (
    <>
      <Button type="button" variant="outline" icon="apps" onClick={() => setOpen(true)}>
        可视化访问权限
      </Button>
      {open && (
        <AccessTreeSheet
          projectId={projectId}
          subject={config.subject}
          title={config.title}
          permissions={permissions()}
          onOpenChange={setOpen}
        />
      )}
    </>
  );
};

const RuleSheet = ({
  props,
  editing,
  onClose
}: {
  props: RuleTableProps;
  editing: Editing;
  onClose: () => void;
}) => {
  const { scope, subjects, editable, reason, draft, onChange } = props;
  const [subject, setSubject] = useState(editing.subject);
  const [rule, setRule] = useState<Rule>(editing.rule);
  const [policyError, setPolicyError] = useState<string>();
  const [errors, setErrors] = useState<ReturnType<typeof validatePermissions>[string][number]>();
  const config = subjects.find((item) => item.subject === subject);
  const conditional = scope === "project" && Boolean(config?.conditional);
  const isNew = editing.index === undefined;
  const withRule = (target: string) => {
    const next = { ...draft };
    if (!isNew && editing.subject && editing.subject !== target) {
      const left = (draft[editing.subject] ?? []).filter((_, i) => i !== editing.index);
      if (left.length) next[editing.subject] = left;
      else delete next[editing.subject];
    }
    const current = draft[target] ?? [];
    next[target] =
      !isNew && editing.subject === target
        ? current.map((item, i) => (i === editing.index ? rule : item))
        : [...current, rule];
    return next;
  };
  const save = () => {
    if (!config) {
      setPolicyError("Select a policy");
      return;
    }
    const found = validatePermissions(scope, { [config.subject]: [rule] })[config.subject]?.[0];
    if (found) {
      setErrors(found);
      return;
    }
    onChange(withRule(config.subject));
    onClose();
  };
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent size="lg">
        <SheetHeader>
          <SheetTitle>{isNew ? "添加规则" : "编辑规则"}</SheetTitle>
          <SheetDescription>
            在一条策略中允许或禁止操作，也可选择仅在满足条件时生效。
          </SheetDescription>
        </SheetHeader>
        <SheetBody>
          <Stack gap={16}>
            <Field label="策略" error={policyError} description={config?.description}>
              <Combobox
                label="策略"
                placeholder="选择策略..."
                emptyText="未找到策略。"
                disabled={!editable}
                invalid={Boolean(policyError)}
                options={[...subjects]
                  .sort((a, b) => a.title.localeCompare(b.title))
                  .map((item) => {
                    const count = draft[item.subject]?.length ?? 0;
                    return {
                      value: item.subject,
                      label: item.title,
                      meta: count ? plural(count, "rule", "rules") : undefined
                    };
                  })}
                value={subject ?? ""}
                onChange={(value) => {
                  setSubject(value);
                  setRule((current) => ({
                    ...current,
                    actions: [],
                    conditions: [],
                    inverted:
                      scope === "project" &&
                      Boolean(subjects.find((item) => item.subject === value)?.conditional) &&
                      current.inverted
                  }));
                  setPolicyError(undefined);
                  setErrors(undefined);
                }}
              />
            </Field>
            <Field label="效果">
              <Gate
                allowed={conditional}
                reason="This policy does not support Forbid rules or conditions"
              >
                <Select
                  label="效果"
                  value={String(rule.inverted)}
                  disabled={!editable || !conditional}
                  options={[
                    { value: "false", label: "允许" },
                    { value: "true", label: "禁止" }
                  ]}
                  onChange={(value) => setRule({ ...rule, inverted: value === "true" })}
                />
              </Gate>
            </Field>
            {config && (
              <>
                <Field label="操作" error={errors?.actions} wide>
                  <Combobox
                    multiple
                    clearable
                    label="操作"
                    placeholder="选择操作..."
                    emptyText="未找到权限操作。"
                    disabled={!editable}
                    invalid={Boolean(errors?.actions)}
                    options={visibleActions(scope, config, rule).map((action) => ({
                      value: action.value,
                      label: action.label,
                      description: action.description
                    }))}
                    value={rule.actions}
                    onChange={(actions) => setRule({ ...rule, actions })}
                  />
                </Field>
                {conditional ? (
                  <ConditionsFields
                    subject={config.subject}
                    scopeLabel={config.title}
                    actions={rule.actions}
                    conditions={rule.conditions}
                    disabled={!editable}
                    reason={reason}
                    errors={errors?.conditions}
                    references={props.references}
                    onChange={(conditions) => setRule({ ...rule, conditions })}
                  />
                ) : (
                  <Muted>
                    {`此策略适用于 ${scope === "project" ? "project" : "organization"} 中的所有位置，没有任何条件限制。`}
                  </Muted>
                )}
              </>
            )}
          </Stack>
        </SheetBody>
        <SheetFooter>
          <Inline gap={8} justify="between">
            <VisualizeAccess
              projectId={scope === "project" ? props.visualizeProjectId : undefined}
              config={config}
              permissions={() => (config ? projectToApi(withRule(config.subject)) : [])}
            />
            <Inline gap={8}>
              <Button variant="ghost" onClick={onClose}>
                取消
              </Button>
              <Button
                variant="primary"
                disabledReason={editable ? undefined : reason}
                onClick={save}
              >
                {isNew ? "添加规则" : "保存规则"}
              </Button>
            </Inline>
          </Inline>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
};

export const RuleTable = (props: RuleTableProps) => {
  const { scope, draft, subjects, editable, reason, errors, onChange } = props;
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<string[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [editing, setEditing] = useState<Editing>();
  const all = useMemo<Row[]>(
    () =>
      [...subjects]
        .sort((a, b) => a.title.localeCompare(b.title))
        .flatMap((config) =>
          (draft[config.subject] ?? []).map((rule, index) => ({
            key: `${config.subject}:${rule.id}`,
            config,
            index,
            rule
          }))
        ),
    [subjects, draft]
  );
  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const policies = new Set(filter);
    return all.filter(
      (row) =>
        (!policies.size || policies.has(row.config.subject)) &&
        [
          row.config.title,
          actionsText(scope, row.config.subject, row.rule.actions),
          conditionsText(row.config.subject, row.rule.conditions)
        ].some((value) => value.toLowerCase().includes(needle))
    );
  }, [all, search, filter, scope]);

  const removeRows = (keys: string[]) => {
    const next = { ...draft };
    subjects.forEach((config) => {
      const kept = (draft[config.subject] ?? []).filter(
        (rule) => !keys.includes(`${config.subject}:${rule.id}`)
      );
      if (kept.length) next[config.subject] = kept;
      else delete next[config.subject];
    });
    onChange(next);
    setSelected([]);
  };

  const edit = (row: Row) =>
    setEditing({ subject: row.config.subject, index: row.index, rule: row.rule });

  const columns: DataTableColumn<Row>[] = [
    {
      id: "effect",
      header: "效果",
      width: 96,
      render: (row) =>
        row.rule.inverted ? <Badge tone="bad">禁止</Badge> : <Badge tone="soft">允许</Badge>
    },
    {
      id: "policy",
      header: "策略",
      grow: true,
      text: (row) => row.config.title,
      render: (row) => (
        <Inline gap={8} wrap={false} style={{ minWidth: 0 }}>
          <RowButton style={{ flex: "none" }} onClick={() => edit(row)}>
            {row.config.title}
          </RowButton>
          {row.config.description && (
            <Tooltip content={row.config.description}>
              <Meta
                mono={false}
                style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
              >
                {row.config.description}
              </Meta>
            </Tooltip>
          )}
          {errors?.[row.config.subject]?.[row.index] && <Badge tone="bad">需要注意</Badge>}
        </Inline>
      )
    },
    {
      id: "actions-text",
      header: "操作",
      grow: true,
      render: (row) =>
        row.rule.actions.length ? (
          <span title={actionsText(scope, row.config.subject, row.rule.actions)}>
            {actionsText(scope, row.config.subject, row.rule.actions)}
          </span>
        ) : (
          <Muted>无操作</Muted>
        )
    },
    {
      id: "where",
      header: "位置",
      grow: true,
      render: (row) =>
        row.rule.conditions.length ? (
          <span title={conditionsText(row.config.subject, row.rule.conditions)}>
            {conditionsText(row.config.subject, row.rule.conditions)}
          </span>
        ) : (
          <Muted>全部位置</Muted>
        )
    }
  ];

  const rowActions: DataTableRowActions<Row> = {
    inline: [
      {
        label: editable ? "编辑规则" : "查看规则",
        icon: "settings",
        onSelect: edit
      }
    ],
    renderMenu: (row) => (
      <>
        <DropdownMenuItem
          disabledReason={editable ? undefined : reason}
          onSelect={() =>
            onChange({
              ...draft,
              [row.config.subject]: [
                ...(draft[row.config.subject] ?? []),
                { ...structuredClone(row.rule), id: ruleId() }
              ]
            })
          }
        >
          <Icon name="copy" />
          复制规则
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          disabledReason={editable ? undefined : reason}
          onSelect={() => removeRows([row.key])}
        >
          <Icon name="trash" />
          删除规则
        </DropdownMenuItem>
      </>
    )
  };

  const policyCount = subjects.filter((config) => draft[config.subject]?.length).length;
  const filtering = Boolean(search || filter.length);
  const ruleCount = filtering
    ? `${rows.length} of ${plural(all.length, "rule", "rules")}`
    : `${plural(all.length, "rule", "rules")} across ${plural(policyCount, "policy", "policies")}`;
  return (
    <>
      <Card
        variant="framed"
        title="策略"
        flush
        action={
          <Inline gap={8}>
            <ListToolbar
              search={search}
              onSearch={setSearch}
              placeholder="搜索规则"
              filter={{
                label: "按策略筛选",
                options: subjects
                  .filter((config) => draft[config.subject]?.length)
                  .map((config) => ({ value: config.subject, label: config.title })),
                selected: filter,
                onToggle: (value) =>
                  setFilter((current) =>
                    current.includes(value)
                      ? current.filter((item) => item !== value)
                      : [...current, value]
                  )
              }}
            />
            <Button
              variant="accent"
              icon="plus"
              disabledReason={editable ? undefined : reason}
              onClick={() =>
                setEditing({
                  subject: filter.length === 1 ? filter[0] : undefined,
                  rule: emptyRule()
                })
              }
            >
              添加规则
            </Button>
          </Inline>
        }
        footer={
          all.length > 0 ? (
            <span
              className={styles.legend}
            >{`${ruleCount}。同一策略上的规则会合并生效，且“拒绝 (Forbid)”优先于“允许 (Allow)”。`}</span>
          ) : undefined
        }
      >
        <DataTable
          label="角色规则"
          rows={rows}
          columns={columns}
          rowActions={rowActions}
          getRowId={(row) => row.key}
          rowLabel={(row) => `${row.config.title} rule`}
          selectable
          selectedIds={selected}
          onSelectionChange={setSelected}
          actionBar={
            <FloatingActionBar
              label="所选规则操作"
              count={selected.length}
              total={rows.length}
              onSelectAll={() => setSelected(rows.map((row) => row.key))}
              onClear={() => setSelected([])}
              noun={selected.length === 1 ? "rule" : "rules"}
              actions={[
                {
                  label: "删除",
                  icon: "trash",
                  danger: true,
                  disabled: !editable,
                  onClick: () => removeRows(selected)
                }
              ]}
            />
          }
          selectionDisabledReason={() => (editable ? undefined : reason)}
          empty={
            filtering ? (
              <NoResultsState
                filters={filter.length > 0}
                onClear={() => {
                  setSearch("");
                  setFilter([]);
                }}
              />
            ) : (
              <EmptyState size="sm" icon="lock" title="暂无规则" />
            )
          }
        />
      </Card>
      {editing && (
        <RuleSheet
          key={`${editing.subject ?? "new"}:${editing.index ?? "new"}`}
          props={props}
          editing={editing}
          onClose={() => setEditing(undefined)}
        />
      )}
    </>
  );
};
