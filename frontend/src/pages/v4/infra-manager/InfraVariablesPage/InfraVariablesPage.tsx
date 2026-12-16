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
import { Button } from "@infisical/cipher/ui/button";
import {
  DataTable,
  type DataTableColumn,
  type DataTableRowActions
} from "@infisical/cipher/ui/data-table";
import { DropdownMenuItem } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Icon } from "@infisical/cipher/ui/icon";
import { Stack } from "@infisical/cipher/ui/layout";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { Meta } from "@infisical/cipher/ui/text";
import { TooltipProvider } from "@infisical/cipher/ui/tooltip";
import { useParams } from "@tanstack/react-router";

import { PageTitle } from "@app/components/PageTitle";
import {
  ProjectPermissionIacVariableActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import {
  formatInfraRelativeTime,
  InfraVariableCategory,
  type TInfraVariable
} from "@app/hooks/api/infraManager";

import { useProjectPermission } from "../../access/permissions";
import { useV4Adapter } from "../../data/adapters";
import { v4Path } from "../../links";
import { InfraLoadError } from "../resources/load-error";
import { attempt } from "../resources/shared";
import { VariableSheet } from "../resources/variable-sheet";

const route = v4Path("/organizations/$orgId/projects/infra-management/$projectId/variables");

const ENVIRONMENT_RESTRICTED =
  "Your role can't change environment variables. They can change what a run executes.";

const variableValue = (variable: TInfraVariable) =>
  variable.sensitive ? "••••••••••••" : variable.value;

const variableBadges = (variable: TInfraVariable) => (
  <>
    {variable.hcl && <Badge tone="outline">HCL</Badge>}
    {variable.sensitive && <Badge tone="warn">敏感</Badge>}
  </>
);

export const InfraVariablesPage = () => {
  const { projectId } = useParams({ from: route });
  const { useInfraProject, actions } = useV4Adapter("infraManager");
  const { variables, loadError } = useInfraProject(projectId);
  const { permission } = useProjectPermission(projectId);
  const canManageEnvironment = permission.can(
    ProjectPermissionIacVariableActions.ManageEnvironment,
    ProjectPermissionSub.IacVariables
  );
  const lockedReason = (variable: TInfraVariable) =>
    variable.category === InfraVariableCategory.Environment && !canManageEnvironment
      ? ENVIRONMENT_RESTRICTED
      : undefined;
  const [variableSheet, setVariableSheet] = useState<{ variable?: TInfraVariable }>();
  const [deleting, setDeleting] = useState<TInfraVariable>();

  const variableColumns: DataTableColumn<TInfraVariable>[] = [
    {
      id: "key",
      header: "密钥",
      primary: true,
      mono: true,
      width: 320,
      text: (variable) => variable.key,
      secondary: (variable) => variable.description || undefined,
      badges: variableBadges
    },
    {
      id: "category",
      header: "分类",
      width: 144,
      render: (variable) => (
        <Badge tone="soft">
          {variable.category === InfraVariableCategory.Terraform ? "Terraform" : "环境"}
        </Badge>
      )
    },
    {
      id: "value",
      header: "值",
      grow: true,
      minWidth: 280,
      render: (variable) => (
        <Meta mono truncate>
          {variableValue(variable)}
        </Meta>
      )
    },
    {
      id: "updated",
      header: "已更新",
      width: 120,
      text: (variable) => formatInfraRelativeTime(variable.updatedAt)
    }
  ];
  const variableActions: DataTableRowActions<TInfraVariable> = {
    menuLabel: "Variable options",
    inline: [
      {
        label: "编辑变量",
        icon: "pencil",
        disabledReason: lockedReason,
        onSelect: (variable) => setVariableSheet({ variable })
      }
    ],
    renderMenu: (variable) => (
      <DropdownMenuItem
        variant="destructive"
        disabledReason={lockedReason(variable)}
        onSelect={() => setDeleting(variable)}
      >
        <Icon name="trash" />
        删除变量
      </DropdownMenuItem>
    )
  };

  return (
    <TooltipProvider>
      <PageTitle title="变量" />
      <Stack gap={24}>
        <PageHeader
          title="变量"
          description="此项目中每次运行接收的输入和密钥。"
          actions={
            <Button variant="accent" icon="plus" onClick={() => setVariableSheet({})}>
              添加变量
            </Button>
          }
        />
        <InfraLoadError message={loadError} />
        <DataTable
          label="变量"
          rows={variables}
          columns={variableColumns}
          getRowId={(variable) => variable.id}
          rowLabel={(variable) => variable.key}
          rowActions={variableActions}
          stackBelow={720}
          empty={
            <EmptyState
              icon="braces"
              title="暂无变量"
              description="添加运行所需的 Terraform 变量和环境变量。"
              actions={
                <Button variant="accent" icon="plus" onClick={() => setVariableSheet({})}>
                  添加变量
                </Button>
              }
            />
          }
        />
      </Stack>
      {variableSheet && (
        <VariableSheet
          projectId={projectId}
          variable={variableSheet.variable}
          canManageEnvironment={canManageEnvironment}
          takenKeys={variables
            .filter((variable) => variable.id !== variableSheet.variable?.id)
            .map((variable) => `${variable.category}:${variable.key}`)}
          onOpenChange={(open) => !open && setVariableSheet(undefined)}
        />
      )}
      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(undefined)}
      >
        <AlertDialogContent tone="danger">
          <AlertDialogHeader>
            <AlertDialogTitle>{`删除 ${deleting?.key ?? ""}？`}</AlertDialogTitle>
            <AlertDialogDescription>
              此后启动的运行将不再接收此变量。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (!deleting) return;
                attempt(
                  actions.deleteVariable(projectId, deleting.id),
                  `${deleting.key} deleted`,
                  `Couldn't delete ${deleting.key}`
                );
                setDeleting(undefined);
              }}
            >
              删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </TooltipProvider>
  );
};
