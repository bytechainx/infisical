import { useState } from "react";
import { subject as caslSubject } from "@casl/ability";
import { format } from "date-fns";
import { UserCogIcon, UsersRoundIcon } from "lucide-react";

import {
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DocumentationLinkBadge,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@app/components/v3";
import {
  ProjectPermissionIdentityActions,
  ProjectPermissionSub,
  useProject,
  useProjectPermission
} from "@app/context";
import { useGetAgentVaultDelegation } from "@app/hooks/api/agentVault";
import { AgentVaultDelegationScope, AgentVaultMemberType } from "@app/hooks/api/agentVault/enums";
import { AgentVaultDocsUrls } from "@app/pages/agent-vault/agent-vault-docs-urls";

import { ManageDelegationSheet, TDelegationSubjectRow } from "./ManageDelegationSheet";
import { memberDisplayName, MemberName } from "./MemberName";
import { MissingAccessBundlesHint } from "./MissingAccessBundlesHint";

type Props = {
  machineIdentityId: string;
  machineIdentityName: string;
};

// A delegation is read with Read on its machine identity and changed with Edit, so without Read the section is hidden.
// Changes happen in the Manage Delegation sheet; this lists who the delegation covers.
export const IdentityDelegationSection = ({ machineIdentityId, machineIdentityName }: Props) => {
  const { projectId } = useProject();
  const { permission } = useProjectPermission();
  const identitySubject = caslSubject(ProjectPermissionSub.Identity, {
    identityId: machineIdentityId
  });
  const canReadDelegation = permission.can(ProjectPermissionIdentityActions.Read, identitySubject);
  const canEditDelegation = permission.can(ProjectPermissionIdentityActions.Edit, identitySubject);

  const { data, isPending, isError, isFetching, refetch } = useGetAgentVaultDelegation(
    projectId,
    machineIdentityId,
    canReadDelegation
  );
  const delegation = data ?? null;
  // Without a successful read the sheet would start from a list it never saw.
  const isLoadError = isError && data === undefined;
  const [isManageOpen, setIsManageOpen] = useState(false);

  if (!canReadDelegation) return null;

  const isAllMembers = delegation?.scope === AgentVaultDelegationScope.AllMembers;
  const subjects: TDelegationSubjectRow[] = [
    ...(delegation?.groups ?? []).map((group) => ({
      type: AgentVaultMemberType.Group as const,
      ...group
    })),
    ...(delegation?.users ?? []).map((user) => ({
      type: AgentVaultMemberType.User as const,
      ...user
    }))
  ];

  const renderList = () => {
    if (isPending) return <Skeleton className="h-16 w-full" />;
    if (isLoadError) {
      return (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>无法加载委托</EmptyTitle>
            <EmptyDescription>
              在添加或移除任何用户和用户组之前，请先重新加载以查看列表。
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              variant="outline"
              size="sm"
              isPending={isFetching}
              onClick={() => refetch().catch(() => {})}
            >
              重新加载
            </Button>
          </EmptyContent>
        </Empty>
      );
    }
    if (!delegation) {
      return (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>暂无用户或用户组</EmptyTitle>
            <EmptyDescription>
              管理委托设置，允许此机器身份代表用户和用户组启动会话。
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      );
    }
    return (
      <Table className="overflow-hidden rounded-md border border-border">
        <TableHeader>
          <TableRow>
            <TableHead>用户或用户组</TableHead>
            <TableHead>已添加</TableHead>
            <TableHead variant="action" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {isAllMembers ? (
            <TableRow>
              <TableCell>
                <div className="flex min-w-0 items-center gap-2.5">
                  <UsersRoundIcon className="size-4 shrink-0 text-muted" />
                  <div className="min-w-0">
                    <div className="truncate">所有项目成员</div>
                    <div className="truncate text-xs leading-4 text-muted">
                      此项目中的所有用户，包括之后添加的用户
                    </div>
                  </div>
                </div>
              </TableCell>
              <TableCell>{format(new Date(delegation.updatedAt), "MMM d, yyyy")}</TableCell>
              <TableCell variant="action">
                <div className="flex items-center justify-end gap-2">
                  <MissingAccessBundlesHint
                    bundles={delegation.missingAccessBundles}
                    machineIdentityName={machineIdentityName}
                    onBehalfOf="project members"
                  />
                </div>
              </TableCell>
            </TableRow>
          ) : (
            subjects.map((subject) => (
              <TableRow key={`${subject.type}:${subject.id}`}>
                <TableCell>
                  <MemberName member={subject} />
                </TableCell>
                <TableCell>{format(new Date(subject.addedAt), "MMM d, yyyy")}</TableCell>
                <TableCell variant="action">
                  <div className="flex items-center justify-end gap-2">
                    <MissingAccessBundlesHint
                      bundles={subject.missingAccessBundles}
                      machineIdentityName={machineIdentityName}
                      onBehalfOf={
                        subject.type === AgentVaultMemberType.Group
                          ? `members of "${memberDisplayName(subject)}"`
                          : `"${memberDisplayName(subject)}"`
                      }
                    />
                  </div>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          委派
          <DocumentationLinkBadge href={AgentVaultDocsUrls.sessionsOnBehalfOfUsers} />
        </CardTitle>
        <CardDescription>
          允许此机器身份使用每位用户的个人值，代表这些用户和用户组启动会话。它仍可启动自己的会话。
        </CardDescription>
        {canEditDelegation && !isPending && !isLoadError && (
          <CardAction>
            <Button variant="av" onClick={() => setIsManageOpen(true)}>
              <UserCogIcon />
              管理委托
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>{renderList()}</CardContent>

      <ManageDelegationSheet
        machineIdentity={isManageOpen ? { id: machineIdentityId, name: machineIdentityName } : null}
        onOpenChange={setIsManageOpen}
      />
    </Card>
  );
};
