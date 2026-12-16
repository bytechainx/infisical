import { useState } from "react";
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
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import { DropdownMenuItem, DropdownMenuSeparator } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Icon } from "@infisical/cipher/ui/icon";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { Loader } from "@infisical/cipher/ui/loader";
import { RowButton } from "@infisical/cipher/ui/row-link";
import { Text } from "@infisical/cipher/ui/text";
import { Tooltip } from "@infisical/cipher/ui/tooltip";

import {
  ApprovalPolicyScope,
  ApprovalPolicyType,
  type CertRequestPolicyConditions,
  type TApprovalPolicy
} from "@app/hooks/api/approvalPolicies/types";

import { failed, saved } from "../../access/toast";
import { copyText } from "../../clipboard";
import { useV4Adapter } from "../../data/adapters";
import { requestedAgo } from "../components/approval";
import { PolicySheet } from "./policy-sheet";

const profileNamesOf = (policy: TApprovalPolicy) =>
  (policy.conditions.conditions as CertRequestPolicyConditions).flatMap(
    (condition) => condition.profileNames
  );

const MAX_PROFILE_BADGES = 3;

export const PolicyProfileBadges = ({
  policy,
  mono
}: {
  policy: TApprovalPolicy;
  mono?: boolean;
}) => {
  const names = profileNamesOf(policy);
  const overflow = names.slice(MAX_PROFILE_BADGES);
  return (
    <Inline gap={4} align="center" wrap={false} style={{ minWidth: 0 }}>
      {names.slice(0, MAX_PROFILE_BADGES).map((name) => (
        <Badge
          key={name}
          size="sm"
          tone="outline"
          mono={mono}
          title={name}
          style={{ minWidth: 0, flexShrink: 1 }}
        >
          <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{name}</span>
        </Badge>
      ))}
      {overflow.length > 0 && (
        <Tooltip content={overflow.join(", ")}>
          <Badge size="sm" tone="soft" style={{ flexShrink: 0 }}>{`+${overflow.length}`}</Badge>
        </Tooltip>
      )}
    </Inline>
  );
};

export const PoliciesTab = ({ projectId }: { projectId: string }) => {
  const approvals = useV4Adapter("approvalRequests");
  const { data: viewer, isPending: viewerPending } = approvals.useViewer(projectId);
  const isAdmin = Boolean(viewer?.isAdmin);
  const { data: policies = [], isPending } = approvals.usePolicies(
    {
      policyType: ApprovalPolicyType.CertRequest,
      scope: ApprovalPolicyScope.Project,
      scopeId: projectId
    },
    { enabled: isAdmin }
  );
  const remove = approvals.useDeletePolicy();
  const [editing, setEditing] = useState<TApprovalPolicy>();
  const [deleting, setDeleting] = useState<TApprovalPolicy>();
  if (viewerPending) return <Loader label="正在加载审批策略" />;
  if (!isAdmin)
    return (
      <EmptyState
        icon="lock"
        title="访问受限"
        description="仅证书管理管理员可以查看和管理证书审批策略。"
      />
    );
  const rows = [...policies].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  const columns: DataTableColumn<TApprovalPolicy>[] = [
    {
      id: "name",
      header: "策略名称",
      primary: true,
      grow: true,
      text: (policy) => policy.name,
      render: (policy) => (
        <Inline gap={8} align="center" wrap={false}>
          <RowButton onClick={() => setEditing(policy)}>{policy.name}</RowButton>
          {policy.scopeType !== ApprovalPolicyScope.PkiApplication && (
            <Badge size="sm" tone="soft">
              旧版
            </Badge>
          )}
        </Inline>
      )
    },
    {
      id: "profiles",
      header: "配置文件",
      width: 360,
      render: (policy) => <PolicyProfileBadges policy={policy} />
    },
    {
      id: "steps",
      header: "审批步骤",
      width: 136,
      render: (policy) => `${policy.steps.length} step${policy.steps.length === 1 ? "" : "s"}`
    },
    {
      id: "created",
      header: "已创建",
      width: 144,
      render: (policy) => requestedAgo(policy.createdAt)
    }
  ];
  return (
    <Stack gap={16}>
      <Text muted>
        在应用外部创建的现有策略仍可编辑。请在应用内部创建新的审批策略。
      </Text>
      <DataTable
        label="证书审批策略"
        rows={rows}
        loading={isPending}
        columns={columns}
        getRowId={(policy) => policy.id}
        rowLabel={(policy) => policy.name}
        rowActions={{
          renderMenu: (policy) => (
            <>
              <DropdownMenuItem
                onSelect={async () => {
                  if (await copyText(policy.id)) saved("Approval policy ID copied");
                }}
              >
                <Icon name="copy" />
                复制 ID
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(policy)}>
                <Icon name="trash" />
                删除策略
              </DropdownMenuItem>
            </>
          )
        }}
        empty={
          <EmptyState size="sm" icon="check-c" title="未找到证书审批策略" />
        }
      />
      <PolicySheet projectId={projectId} policy={editing} onClose={() => setEditing(undefined)} />
      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(undefined)}
      >
        <AlertDialogContent tone="danger" confirmText="删除">
          <AlertDialogHeader>
            <AlertDialogTitle>{`删除 ${deleting?.name ?? "policy"}？`}</AlertDialogTitle>
            <AlertDialogDescription>
              来自其配置文件的证书不再需要此审批。此操作无法撤销。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={async () => {
                if (!deleting) return;
                try {
                  await remove.mutateAsync({
                    policyType: ApprovalPolicyType.CertRequest,
                    policyId: deleting.id
                  });
                } catch (error) {
                  failed("Failed to delete policy", error);
                  return;
                }
                saved("Policy deleted");
              }}
            >
              删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Stack>
  );
};
