import { useState } from "react";
import { MoreHorizontalIcon, PencilIcon, PlusIcon, TrashIcon, VariableIcon } from "lucide-react";

import { PageTitle } from "@app/components/PageTitle";
import {
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmationAlertDialog,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  IconButton,
  PageHeader,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsList,
  TabsTrigger
} from "@app/components/v3";
import { ProjectPermissionSub, useProject, useProjectPermission } from "@app/context";
import { ProjectPermissionIacVariableActions } from "@app/context/ProjectPermissionContext/types";
import {
  formatInfraRelativeTime,
  infraManagerActions,
  InfraVariableCategory,
  TInfraVariable,
  useInfraProject
} from "@app/hooks/api/infraManager";
import { ProjectType } from "@app/hooks/api/projects/types";

import { InfraLoadError } from "../components/InfraLoadError";
import { runInfraAction } from "../components/runInfraAction";
import { VariableSheet } from "./components/VariableSheet";

const CATEGORY_TABS: Record<InfraVariableCategory, string> = {
  [InfraVariableCategory.Terraform]: "Terraform Variables",
  [InfraVariableCategory.Environment]: "Environment Variables"
};

const VariableValue = ({ variable }: { variable: TInfraVariable }) => {
  return (
    <span className="block max-w-96 truncate font-mono text-xs">
      {variable.sensitive
        ? "••••••••••••"
        : variable.value || <span className="text-muted">空</span>}
    </span>
  );
};

const RowActions = ({
  label,
  onEdit,
  onDelete
}: {
  label: string;
  onEdit: () => void;
  onDelete: () => void;
}) => (
  <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <IconButton variant="ghost" size="xs" aria-label={label}>
        <MoreHorizontalIcon />
      </IconButton>
    </DropdownMenuTrigger>
    <DropdownMenuContent sideOffset={2} align="end">
      <DropdownMenuItem onClick={onEdit}>
        <PencilIcon />
        编辑
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem variant="danger" onClick={onDelete}>
        <TrashIcon />
        删除
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
);

export const InfraVariablesPage = () => {
  const { projectId } = useProject();
  const { permission } = useProjectPermission();
  const canManageEnvironment = permission.can(
    ProjectPermissionIacVariableActions.ManageEnvironment,
    ProjectPermissionSub.IacVariables
  );
  const { variables, loadError } = useInfraProject(projectId);
  const [category, setCategory] = useState(InfraVariableCategory.Terraform);
  const [variableSheet, setVariableSheet] = useState<{ variable: TInfraVariable | null } | null>(
    null
  );
  const [variableToDelete, setVariableToDelete] = useState<TInfraVariable | null>(null);

  const displayed = variables.filter((variable) => variable.category === category);
  const isReadOnlyCategory =
    category === InfraVariableCategory.Environment && !canManageEnvironment;

  return (
    <div className="mx-auto mb-6 flex w-full max-w-8xl flex-col gap-5">
      <PageTitle title="变量" />
      <PageHeader
        scope={ProjectType.InfraManager}
        icon={VariableIcon}
        title="变量"
        description="此项目中每次运行所接收的输入和密钥。"
      />
      <InfraLoadError message={loadError} />

      <Card>
        <CardHeader>
          <CardTitle>变量</CardTitle>
          <CardDescription>
            Terraform 变量用于设置配置中声明的输入。环境变量则设置在执行每次 plan 和 apply 的 shell 中。
          </CardDescription>
          <CardAction>
            <Button variant="project" onClick={() => setVariableSheet({ variable: null })}>
              <PlusIcon />
              添加变量
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent>
          <Tabs
            value={category}
            onValueChange={(value) => setCategory(value as InfraVariableCategory)}
          >
            <TabsList>
              {Object.values(InfraVariableCategory).map((value) => (
                <TabsTrigger key={value} value={value}>
                  {CATEGORY_TABS[value]}
                  <span className="text-xs text-muted">
                    {variables.filter((variable) => variable.category === value).length}
                  </span>
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          {isReadOnlyCategory && (
            <p className="mt-3 text-sm text-muted">
              您的角色无法更改环境变量。由于环境变量会改变运行时的执行内容，只有具备读取项目中所有密钥权限的成员才能设置它们。
            </p>
          )}
        </CardContent>
        {displayed.length === 0 ? (
          <CardContent>
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>否 {CATEGORY_TABS[category].toLowerCase()}</EmptyTitle>
                <EmptyDescription>添加一个以在每次运行时传入。</EmptyDescription>
              </EmptyHeader>
            </Empty>
          </CardContent>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-1/4">密钥</TableHead>
                <TableHead className="w-2/5">值</TableHead>
                <TableHead>已更新</TableHead>
                <TableHead variant="action" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {displayed.map((variable) => (
                <TableRow key={variable.id}>
                  <TableCell>
                    <span className="flex flex-col gap-0.5">
                      <span className="flex items-center gap-2 font-mono text-sm">
                        {variable.key}
                        {variable.hcl && <Badge variant="neutral">HCL</Badge>}
                        {variable.sensitive && <Badge variant="neutral">敏感</Badge>}
                      </span>
                      {variable.description && (
                        <span className="text-xs text-muted">{variable.description}</span>
                      )}
                    </span>
                  </TableCell>
                  <TableCell>
                    <VariableValue variable={variable} />
                  </TableCell>
                  <TableCell className="text-sm text-muted">
                    {formatInfraRelativeTime(variable.updatedAt)}
                  </TableCell>
                  <TableCell variant="action">
                    {!isReadOnlyCategory && (
                      <RowActions
                        label="打开变量操作"
                        onEdit={() => setVariableSheet({ variable })}
                        onDelete={() => setVariableToDelete(variable)}
                      />
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <VariableSheet
        isOpen={Boolean(variableSheet)}
        onOpenChange={(isOpen) => !isOpen && setVariableSheet(null)}
        variable={variableSheet?.variable ?? null}
        defaultCategory={isReadOnlyCategory ? InfraVariableCategory.Terraform : category}
        canManageEnvironment={canManageEnvironment}
      />
      <ConfirmationAlertDialog
        isOpen={Boolean(variableToDelete)}
        onOpenChange={(isOpen) => !isOpen && setVariableToDelete(null)}
        title={`删除“${variableToDelete?.key}”`}
        description="运行将停止接收此变量。此操作不可撤销。"
        confirmKey={variableToDelete?.key ?? ""}
        onConfirm={() => {
          if (!variableToDelete) return;
          runInfraAction(
            infraManagerActions.deleteVariable(projectId, variableToDelete.id),
            `Variable "${variableToDelete.key}" deleted`,
            "Couldn't delete the variable"
          );
          setVariableToDelete(null);
        }}
      />
    </div>
  );
};
