import { useEffect, useMemo, useState } from "react";
import { FilterBar, type FilterBarFilter } from "@infisical/cipher/patterns/filter-bar";
import { Alert } from "@infisical/cipher/ui/alert";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import { DropdownMenuItem } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { Popover, PopoverContent, PopoverTrigger } from "@infisical/cipher/ui/popover";
import { RowButton } from "@infisical/cipher/ui/row-link";

import { SecretApprovalPoliciesUpgradeIntent } from "@app/components/license/UpgradeGate/upgrade-intents";
import {
  ProjectPermissionActions,
  ProjectPermissionMemberActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import { getMemberLabel } from "@app/helpers/members";
import type { TAccessApprovalPolicy } from "@app/hooks/api/accessApproval/types";
import { PolicyType } from "@app/hooks/api/policies/enums";
import type { Project } from "@app/hooks/api/projects/types";
import type { TWorkspaceUser } from "@app/hooks/api/users/types";

import { useOrgId, useProjectPermission } from "../../../access/permissions";
import { usePagedList } from "../../../access/ui";
import { useV4Adapter } from "../../../data/adapters";
import { useUpgradeGate } from "../../../license";
import { PolicySheet, type PolicyRecord } from "./policy-sheet";
import { groupApproversBySequence, POLICY_TYPE_LABELS } from "./policy.utils";
import { RemovePolicyDialog } from "./remove-policy-dialog";

import styles from "./policies.module.css";

const RESTRICTED = "Your role doesn't allow this";
const PAYWALL = {
  intent: SecretApprovalPoliciesUpgradeIntent,
  paywallKey: "secret-manager.approval-policy-list"
};

const firstEnvironmentName = (policy: PolicyRecord) =>
  policy.environments.map((env) => env.name.toLowerCase()).sort()[0] ?? "";

const ApproversSummary = ({
  policy,
  members,
  groups,
  delegatedName
}: {
  policy: PolicyRecord;
  members: TWorkspaceUser[];
  groups: { group: { id: string; name: string } }[];
  delegatedName: string;
}) => {
  const steps = groupApproversBySequence(policy.approvers, policy.approvals);
  const total = steps.reduce((count, step) => count + step.user.length + step.group.length, 0);
  let label = "No approvers";
  if (policy.delegatedApproval) label = delegatedName;
  else if (steps.length > 1) label = `${steps.length} steps`;
  else if (total) label = `${total} approver${total === 1 ? "" : "s"}`;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="link"
          underline="hover"
          aria-label={`${policy.name || "unnamed policy"} 的审批人`}
        >
          {label}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" style={{ width: 288 }}>
        {policy.delegatedApproval && (
          <span className={styles.secondary}>请求的审批位置为 {delegatedName}.</span>
        )}
        {!policy.delegatedApproval && !steps.length && (
          <span className={styles.secondary}>尚未配置审批人。</span>
        )}
        {!policy.delegatedApproval && steps.length > 0 && (
          <Stack gap={12}>
            {steps.map((step) => {
              const groupNames = step.group.map(
                (entry) => groups.find(({ group }) => group.id === entry.id)?.group.name ?? entry.id
              );
              return (
                <Stack key={step.sequence} gap={6}>
                  <span className={styles.groupLabel}>
                    {steps.length > 1 && `第 ${step.sequence} 步：`}
                    {step.approvals} {step.approvals === 1 ? "审批" : "审批"} 必填
                  </span>
                  <dl className={styles.approverList}>
                    <dt>用户</dt>
                    <dd>
                      {step.user.length ? (
                        <ul className={styles.names}>
                          {step.user.map((approver) => {
                            const member = members.find((entry) => entry.user.id === approver.id);
                            const inactive = member && member.user.isOrgMembershipActive === false;
                            return (
                              <li key={approver.id} data-muted={!member || inactive || undefined}>
                                {member ? getMemberLabel(member) : approver.name || approver.id}
                                {!member && <Badge tone="outline">已移除</Badge>}
                                {inactive && <Badge tone="outline">未启用</Badge>}
                              </li>
                            );
                          })}
                        </ul>
                      ) : (
                        <span className={styles.secondary}>无</span>
                      )}
                    </dd>
                    <dt>组</dt>
                    <dd>
                      {groupNames.length ? (
                        groupNames.join(", ")
                      ) : (
                        <span className={styles.secondary}>无</span>
                      )}
                    </dd>
                  </dl>
                </Stack>
              );
            })}
          </Stack>
        )}
      </PopoverContent>
    </Popover>
  );
};

export const ApprovalPolicies = ({
  project,
  openAddPolicy,
  onAddPolicyOpened
}: {
  project: Project;
  openAddPolicy?: PolicyType | null;
  onAddPolicyOpened?: () => void;
}) => {
  const orgId = useOrgId();
  const adapter = useV4Adapter("approvalPolicies");
  const { permission } = useProjectPermission(project.id);
  const { openUpgradeGate, upgradeGate } = useUpgradeGate();
  const { data: gates } = adapter.useGates(orgId);
  const canRead = permission.can(
    ProjectPermissionActions.Read,
    ProjectPermissionSub.SecretApproval
  );
  const canCreate = permission.can(
    ProjectPermissionActions.Create,
    ProjectPermissionSub.SecretApproval
  );
  const canEdit = permission.can(
    ProjectPermissionActions.Edit,
    ProjectPermissionSub.SecretApproval
  );
  const canDelete = permission.can(
    ProjectPermissionActions.Delete,
    ProjectPermissionSub.SecretApproval
  );
  const canReadMembers = permission.can(
    ProjectPermissionMemberActions.Read,
    ProjectPermissionSub.Member
  );
  const canReadGroups = permission.can(ProjectPermissionActions.Read, ProjectPermissionSub.Groups);

  const accessPolicies = adapter.useAccessPolicies(project.slug, {
    enabled: canRead && Boolean(project.slug)
  });
  const changePolicies = adapter.useChangePolicies(project.id, { enabled: canRead });
  const approverOptions = adapter.useApproverOptions(project.id, {
    members: canReadMembers,
    groups: canReadGroups
  });
  const hasDelegated = (accessPolicies.data ?? []).some((policy) => policy.delegatedApproval);
  const { data: delegatedOptions = [] } = adapter.useDelegatedApprovalOptions({
    enabled: hasDelegated
  });

  const policies = useMemo<PolicyRecord[]>(
    () =>
      [
        ...(accessPolicies.data ?? []).map((policy) => ({
          ...policy,
          policyType: PolicyType.AccessPolicy
        })),
        ...(changePolicies.data ?? []).map(
          (policy) =>
            ({ ...policy, policyType: PolicyType.ChangePolicy }) as unknown as TAccessApprovalPolicy
        )
      ].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()),
    [accessPolicies.data, changePolicies.data]
  );
  const isLoading = canRead && (accessPolicies.isPending || changePolicies.isPending);
  const isError = Boolean(accessPolicies.error || changePolicies.error);
  const isRetrying = accessPolicies.isFetching || changePolicies.isFetching;
  const retryPolicies = (
    <Button
      variant="outline"
      size="xs"
      icon="sync"
      loading={isRetrying}
      onClick={() => {
        accessPolicies.refetch();
        changePolicies.refetch();
      }}
    >
      重试
    </Button>
  );

  const [filters, setFilters] = useState<FilterBarFilter[]>([]);
  const typeFilter = filters.find((filter) => filter.field === "type")?.values[0];
  const environmentFilter = filters.find((filter) => filter.field === "environment")?.values ?? [];
  const filtered = useMemo(
    () =>
      policies.filter(
        (policy) =>
          (!typeFilter || policy.policyType === typeFilter) &&
          (!environmentFilter.length ||
            policy.environments.some((env) => environmentFilter.includes(env.id)))
      ),
    [policies, typeFilter, environmentFilter]
  );
  const list = usePagedList({
    table: "approvalPoliciesTable",
    rows: filtered,
    initialSort: { columnId: "name", direction: "asc" },
    matches: (policy, needle) =>
      policy.name.toLowerCase().includes(needle) ||
      policy.environments.some((env) => env.name.toLowerCase().includes(needle)) ||
      (policy.secretPath ?? "*").toLowerCase().includes(needle),
    compare: (a, b, columnId) => {
      if (columnId === "type") return a.policyType.localeCompare(b.policyType);
      if (columnId === "environment")
        return firstEnvironmentName(a).localeCompare(firstEnvironmentName(b));
      if (columnId === "path")
        return (a.secretPath ?? "*")
          .toLowerCase()
          .localeCompare((b.secretPath ?? "*").toLowerCase());
      return a.name.toLowerCase().localeCompare(b.name.toLowerCase());
    }
  });

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<PolicyRecord>();
  const [removing, setRemoving] = useState<PolicyRecord>();

  const [createType, setCreateType] = useState(PolicyType.ChangePolicy);
  const openCreate = (policyType = PolicyType.ChangePolicy) => {
    if (gates && !gates.secretApproval) {
      openUpgradeGate(PAYWALL);
      return;
    }
    setCreateType(policyType);
    setEditing(undefined);
    setSheetOpen(true);
  };
  useEffect(() => {
    if (!openAddPolicy || !gates) return;
    onAddPolicyOpened?.();
    if (canCreate) openCreate(openAddPolicy);
  }, [openAddPolicy, gates]);
  const openEdit = (policy: PolicyRecord) => {
    setEditing(policy);
    setSheetOpen(true);
  };
  const delegatedName = (policy: PolicyRecord) =>
    delegatedOptions.find((option) => option.type === policy.delegatedApproval?.type)?.name ??
    "the external approval system";

  const columns: DataTableColumn<PolicyRecord>[] = [
    {
      id: "name",
      header: "名称",
      primary: true,
      grow: true,
      sortable: true,
      text: (policy) => policy.name || "Unnamed policy",
      render: (policy) =>
        canEdit ? (
          <RowButton onClick={() => openEdit(policy)}>{policy.name || "未命名策略"}</RowButton>
        ) : (
          <Button variant="link" underline="hover" disabledReason={RESTRICTED}>
            {policy.name || "未命名策略"}
          </Button>
        )
    },
    {
      id: "environment",
      header: "环境",
      width: 200,
      sortable: true,
      text: (policy) => policy.environments.map((env) => env.name).join(", "),
      render: (policy) => policy.environments.map((env) => env.name).join(", ")
    },
    {
      id: "path",
      header: "密钥路径",
      width: 160,
      mono: true,
      sortable: true,
      text: (policy) => policy.secretPath || "*",
      render: (policy) => policy.secretPath || "*"
    },
    {
      id: "type",
      header: "类型",
      width: 140,
      sortable: true,
      render: (policy) => (
        <Badge tone={policy.policyType === PolicyType.AccessPolicy ? "info" : "soft"}>
          {POLICY_TYPE_LABELS[policy.policyType]}
        </Badge>
      )
    },
    {
      id: "approvers",
      header: "审批人",
      width: 160,
      render: (policy) => (
        <ApproversSummary
          policy={policy}
          members={approverOptions.members}
          groups={approverOptions.groups}
          delegatedName={delegatedName(policy)}
        />
      )
    }
  ];

  const searching = Boolean(list.search.trim() || typeFilter || environmentFilter.length);
  const addPolicy = (
    <Button
      variant="accent"
      icon="plus"
      disabledReason={canCreate ? undefined : RESTRICTED}
      onClick={() => openCreate()}
    >
      添加策略
    </Button>
  );

  if (!canRead)
    return (
      <EmptyState
        icon="lock"
        title="您无权访问审批策略"
        description="请向项目管理员申请密钥审批的读取权限。"
      />
    );

  return (
    <Stack gap="toolbar">
      <FilterBar
        label="策略筛选器"
        editor="batched"
        fields={[
          {
            key: "environment",
            label: "环境",
            type: "multi-select",
            searchable: true,
            options: project.environments.map((env) => ({ value: env.id, label: env.name }))
          },
          {
            key: "type",
            label: "策略类型",
            type: "select",
            options: Object.values(PolicyType).map((type) => ({
              value: type,
              label: POLICY_TYPE_LABELS[type]
            }))
          }
        ]}
        value={filters}
        onChange={(next) => {
          setFilters(next);
          list.resetPage();
        }}
        search={
          <Input
            icon="search"
            aria-label="搜索审批策略"
            placeholder="按名称、环境或密钥路径搜索"
            slashShortcut
            value={list.search}
            onChange={(event) => list.setSearch(event.target.value)}
          />
        }
        actions={addPolicy}
      />
      {isError && policies.length > 0 && (
        <Alert tone="bad" title="无法加载所有审批策略" actions={retryPolicies} />
      )}
      {approverOptions.isError && (
        <Alert
          tone="bad"
          title="无法加载所有审批人建议"
          actions={
            <Button
              variant="outline"
              size="xs"
              icon="sync"
              loading={approverOptions.isFetching}
              onClick={approverOptions.refetch}
            >
              重试
            </Button>
          }
        >
          您仍可直接输入项目成员的精确邮箱。
        </Alert>
      )}
      <DataTable
        label="审批策略"
        rows={list.pageRows}
        columns={columns}
        loading={isLoading}
        loadingRows={5}
        getRowId={(policy) => policy.id}
        rowLabel={(policy) => policy.name || "Unnamed policy"}
        sort={list.sort}
        onSortChange={list.setSort}
        rowActions={{
          inline: [
            {
              label: "编辑策略",
              icon: "pencil",
              onSelect: openEdit,
              disabledReason: () => (canEdit ? undefined : RESTRICTED)
            }
          ],
          renderMenu: (policy) => (
            <DropdownMenuItem
              variant="destructive"
              disabledReason={canDelete ? undefined : RESTRICTED}

              onSelect={() => setRemoving(policy)}
            >
              <Icon name="trash" />
              移除策略
            </DropdownMenuItem>
          )
        }}
        empty={
          (isError && !policies.length && (
            <EmptyState
              ghost={false}
              size="sm"
              icon="alert"
              title="无法加载审批策略"
              actions={retryPolicies}
            />
          )) ||
          (searching && policies.length ? (
            <NoResultsState
              filters={filters.length > 0}
              onClear={() => {
                setFilters([]);
                list.setSearch("");
                list.resetPage();
              }}
            />
          ) : (
            <EmptyState
              size="sm"
              title="暂无策略"
              description="密钥变更和访问请求均需审批。"
              actions={
                <Button
                  icon="plus"
                  disabledReason={canCreate ? undefined : RESTRICTED}
                  onClick={() => openCreate()}
                >
                  添加策略
                </Button>
              }
            />
          ))
        }
        pagination={isLoading ? undefined : list.pagination}
      />
      <PolicySheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        policy={editing}
        initialPolicyType={createType}
        project={project}
        approverOptions={approverOptions}
        enterpriseAppConnections={Boolean(gates?.enterpriseAppConnections)}
      />
      <RemovePolicyDialog
        policy={removing}
        project={project}
        onClose={() => setRemoving(undefined)}
      />
      {upgradeGate}
    </Stack>
  );
};
