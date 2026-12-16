import { useState } from "react";
import { subject as caslSubject } from "@casl/ability";
import { Button } from "@infisical/cipher/ui/button";
import { Card } from "@infisical/cipher/ui/card";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Icon } from "@infisical/cipher/ui/icon";
import { Inline } from "@infisical/cipher/ui/layout";
import { UserCogIcon, UsersRoundIcon } from "lucide-react";

import {
  ProjectPermissionIdentityActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import { AgentVaultDelegationScope } from "@app/hooks/api/agentVault/enums";

import { useV4Adapter } from "../../../data/adapters";
import { useProjectPermission } from "../../permissions";
import { useProjectScope } from "../../project/scope";
import { formatDate } from "../../roles";
import {
  ALL_MEMBERS,
  DELEGATION_DOCS_URL,
  hasMissingAccess,
  MissingAccessHint,
  SubjectName,
  delegationSubjects,
  subjectOnBehalfOf,
  type DelegationSubject
} from "./delegation-common";
import { ManageDelegationSheet } from "./delegation-sheet";

export const AgentVaultIdentityDelegationSection = ({
  machineIdentityId,
  machineIdentityName
}: {
  machineIdentityId: string;
  machineIdentityName: string;
}) => {
  const { projectId } = useProjectScope();
  const av = useV4Adapter("agentVault");
  const { permission } = useProjectPermission(projectId);
  const identitySubject = caslSubject(ProjectPermissionSub.Identity, {
    identityId: machineIdentityId
  });
  const canReadDelegation = permission.can(ProjectPermissionIdentityActions.Read, identitySubject);
  const canEditDelegation = permission.can(ProjectPermissionIdentityActions.Edit, identitySubject);
  const { data, isPending, error, isFetching, refetch } = av.useDelegation(
    projectId,
    machineIdentityId,
    canReadDelegation
  );
  const [managing, setManaging] = useState(false);

  if (!canReadDelegation) return null;

  const delegation = data ?? null;
  const loadFailed = Boolean(error) && data === undefined;
  const isAllMembers = delegation?.scope === AgentVaultDelegationScope.AllMembers;
  const rows: DelegationSubject[] = isAllMembers
    ? [
        {
          key: ALL_MEMBERS,
          type: ALL_MEMBERS,
          id: ALL_MEMBERS,
          name: "All project members",
          subtitle: "此项目中的所有用户，包括之后添加的用户",
          addedAt: delegation.updatedAt,
          missingAccessBundles: delegation.missingAccessBundles,
          missingServices: delegation.missingServices,
          missingSkills: delegation.missingSkills
        }
      ]
    : delegationSubjects(delegation);

  const columns: DataTableColumn<DelegationSubject>[] = [
    {
      id: "subject",
      header: "用户或用户组",
      grow: true,
      render: (subject) => (
        <Inline gap={8}>
          {subject.key === ALL_MEMBERS && (
            <Icon icon={UsersRoundIcon} size="var(--cipher-size-icon-small)" />
          )}
          <SubjectName name={subject.name} subtitle={subject.subtitle} />
        </Inline>
      )
    },
    {
      id: "added",
      header: "已添加",
      render: (subject) => <span>{formatDate(subject.addedAt)}</span>
    },
    {
      id: "excluded",
      header: "排除的访问权限",
      render: (subject) =>
        hasMissingAccess(subject) ? (
          <MissingAccessHint
            access={subject}
            machineIdentityName={machineIdentityName}
            onBehalfOf={
              subject.key === ALL_MEMBERS ? "project members" : subjectOnBehalfOf(subject)
            }
          />
        ) : null
    }
  ];

  let body = <EmptyState size="sm" icon="user" title="暂无用户或用户组" />;
  if (loadFailed)
    body = (
      <EmptyState
        size="sm"
        icon="alert"
        title="无法加载委托"
        description="在添加或移除任何用户和用户组之前，请先重新加载以查看列表。"
        actions={
          <Button variant="outline" size="sm" loading={isFetching} onClick={() => refetch()}>
            重新加载
          </Button>
        }
      />
    );
  else if (rows.length || isPending)
    body = (
      <DataTable
        label="委派"
        rows={rows}
        columns={columns}
        getRowId={(subject) => subject.key}
        rowLabel={(subject) => subject.name}
        loading={isPending}
        loadingRows={3}
      />
    );

  return (
    <>
      <Card
        variant="framed"
        title="委派"
        hint="Lets this machine identity start sessions on behalf of these users and groups, using each user's personal values. It can still start its own sessions."
        badges={<DocumentationLink href={DELEGATION_DOCS_URL} subject="delegation" />}
        action={
          canEditDelegation &&
          !isPending &&
          !loadFailed && (
            <Button variant="outline" icon={UserCogIcon} onClick={() => setManaging(true)}>
              管理委托
            </Button>
          )
        }
      >
        {body}
      </Card>
      <ManageDelegationSheet
        machineIdentity={
          managing ? { id: machineIdentityId, name: machineIdentityName } : undefined
        }
        onOpenChange={setManaging}
      />
    </>
  );
};
