import { useState } from "react";
import { subject } from "@casl/ability";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@infisical/cipher/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Icon } from "@infisical/cipher/ui/icon";
import { DetailLayout, Inline, Stack } from "@infisical/cipher/ui/layout";
import { DataList } from "@infisical/cipher/ui/list";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { CopyValue } from "@infisical/cipher/ui/sensitive-editor";
import { useParams } from "@tanstack/react-router";

import {
  ProjectPermissionMemberActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import { ActorType } from "@app/hooks/api/auditLogs/enums";
import { ProjectType } from "@app/hooks/api/projects/types";
import { ProjectAccessControlTabs } from "@app/types/project";

import { copyText } from "../../clipboard";
import { useV4Adapter } from "../../data/adapters";
import { useV4Session } from "../../data/session/contract";
import { PageLoader } from "../../shell/project-gate";
import { accessLinks } from "../links";
import { useGo } from "../navigation";
import { useProjectPermission } from "../permissions";
import { formatDate } from "../roles";
import { failed, saved, toast } from "../toast";
import { AccessRestricted, Muted, RESTRICTED, projectPermission } from "../ui";
import { ProjectAccessExtras } from "./access-extras";
import { personName } from "./member-access";
import { type AssumeTarget, AssumePrivilegesDialog, RemoveMemberDialog } from "./member-dialogs";
import { MemberRolesSection } from "./member-roles";
import { PermissionAuditAction } from "./permission-audit-sheet";
import { accessLabel, accessNoun, canAssumeUserIn } from "./product";
import { useProjectScope } from "./scope";

export const ProjectMemberDetail = () => {
  const scope = useProjectScope();
  const { orgId, projectId } = scope;
  const { membershipId = "" } = useParams({ strict: false });
  const access = useV4Adapter("access");
  const go = useGo();
  const session = useV4Session();
  const { permission, isPending: permissionPending } = useProjectPermission(projectId);
  const query = access.useProjectUser(projectId, membershipId, scope.projectType);
  const removeUsers = access.useRemoveProjectUsers();
  const [removing, setRemoving] = useState(false);
  const [assuming, setAssuming] = useState<AssumeTarget>();
  const listHref = accessLinks.project(scope, ProjectAccessControlTabs.Member);
  const breadcrumb = [{ label: `${accessLabel(scope.projectType, "users")}`, href: listHref }];

  if (permissionPending || query.isPending) return <PageLoader label="正在加载用户" />;
  if (!permission.can(ProjectPermissionMemberActions.Read, ProjectPermissionSub.Member))
    return (
      <Stack gap={24}>
        <PageHeader breadcrumb={breadcrumb} title={`${accessLabel(scope.projectType, "user")}`} />
        <AccessRestricted
          missing={[
            projectPermission(ProjectPermissionMemberActions.Read, ProjectPermissionSub.Member)
          ]}
        />
      </Stack>
    );

  const member = query.data;
  if (!member)
    return (
      <Stack gap={24}>
        <PageHeader breadcrumb={breadcrumb} title={`${accessLabel(scope.projectType, "user")}`} />
        <EmptyState title="未找到用户" />
      </Stack>
    );

  const { user } = member;
  const isSelf = user.email === session.user.email;
  const name = personName(user) ?? user.email;
  const assumable = canAssumeUserIn(scope.projectType);
  const canAssume = permission.can(
    ProjectPermissionMemberActions.AssumePrivileges,
    subject(ProjectPermissionSub.Member, { userEmail: user.email })
  );
  const canDelete = permission.can(
    ProjectPermissionMemberActions.Delete,
    ProjectPermissionSub.Member
  );

  const isCertManager = scope.projectType === ProjectType.CertificateManager;

  const remove = async () => {
    setRemoving(false);
    try {
      await removeUsers.mutateAsync({
        orgId,
        usernames: [user.username],
        projectId,
        projectType: scope.projectType
      });
      saved(`Successfully removed user from ${accessNoun(scope.projectType)}`);
      go(listHref);
    } catch (error) {
      failed(`Failed to remove user from ${accessNoun(scope.projectType)}`, error);
    }
  };

  return (
    <Stack gap={24}>
      <PageHeader
        breadcrumb={breadcrumb}
        title={name}
        actions={
          <Inline gap={8}>
            {!isCertManager && (
              <PermissionAuditAction
                projectId={projectId}
                projectType={scope.projectType}
                target={{ membershipId: member.id }}
                targetName={name}
              />
            )}
            {isSelf ? (
              <Badge
                reason="You cannot modify your own membership. Ask a project admin to make changes to your membership."
                tone="info"
                icon="info"
                size="control-sm"
                collapse
              >
                <span aria-hidden="true">您</span>
                <span className="sr-only">{`您的 ${accessNoun(scope.projectType)} 成员身份`}</span>
              </Badge>
            ) : (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" iconRight="more">
                    选项
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    onSelect={async () => {
                      if (await copyText(user.id))
                        toast({ tone: "neutral", title: "用户 ID 已复制到剪贴板" });
                    }}
                  >
                    <Icon name="copy" />
                    复制用户 ID
                  </DropdownMenuItem>
                  {assumable && (
                    <DropdownMenuItem
                      disabledReason={canAssume ? undefined : RESTRICTED}
                      onSelect={() => setAssuming({ id: user.id, type: ActorType.USER })}
                    >
                      <Icon name="user" />
                      临时提权
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    disabledReason={canDelete ? undefined : RESTRICTED}
                    onSelect={() => setRemoving(true)}
                  >
                    <Icon name="trash" />
                    {`从 ${accessNoun(scope.projectType)} 中移除用户`}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </Inline>
        }
      />
      <DetailLayout
        asideLabel="Details"
        aside={
          <Card variant="framed">
            <CardHeader>
              <CardTitle>详情</CardTitle>
            </CardHeader>
            <CardContent>
              <DataList
                variant="props"
                density="compact"
                items={[
                  ["Name", personName(user) ?? <Muted>-</Muted>],
                  [
                    "ID",
                    <CopyValue key="id" value={user.id} label="复制用户 ID">
                      <code>{user.id}</code>
                    </CopyValue>
                  ],
                  ["Email", <CopyValue key="email" value={user.email} label="复制用户邮箱" />],
                  ...(user.username !== user.email ? ([["Username", user.username]] as const) : []),
                  [`Joined ${accessNoun(scope.projectType)}`, formatDate(member.createdAt)]
                ]}
              />
            </CardContent>
          </Card>
        }
      >
        <Stack gap={24}>
          <MemberRolesSection member={member} projectId={projectId} isSelf={isSelf} />
          <ProjectAccessExtras
            projectId={projectId}
            projectType={scope.projectType}
            readOnly={isSelf}
            roles={member.roles}
            target={{
              type: "user",
              membershipId: member.id,
              userId: user.id,
              email: user.email,
              name
            }}
          />
        </Stack>
      </DetailLayout>
      <RemoveMemberDialog
        name={removing ? name : undefined}
        onOpenChange={(next) => !next && setRemoving(false)}
        onConfirm={remove}
      />
      <AssumePrivilegesDialog
        projectId={projectId}
        target={assuming}
        onOpenChange={(next) => !next && setAssuming(undefined)}
      />
    </Stack>
  );
};
