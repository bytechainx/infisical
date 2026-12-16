import { type MouseEvent, type ReactNode, useState } from "react";
import { Alert } from "@infisical/cipher/ui/alert";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Card } from "@infisical/cipher/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Field } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { DetailLayout, Inline, Stack } from "@infisical/cipher/ui/layout";
import { DataList } from "@infisical/cipher/ui/list";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { CopyValue } from "@infisical/cipher/ui/sensitive-editor";
import { Switch } from "@infisical/cipher/ui/switch";
import { useParams } from "@tanstack/react-router";
import { BanIcon, UserRoundXIcon } from "lucide-react";

import {
  OrgPermissionIdentityActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import {
  ProjectPermissionIdentityActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import { supportsAssumePrivileges } from "@app/helpers/project";
import { AlertResourceType } from "@app/hooks/api/alerts/types";
import type { Identity } from "@app/hooks/api/identities/types";
import { ProjectType } from "@app/hooks/api/projects/types";
import { ProjectAccessControlTabs } from "@app/types/project";

import { copyText } from "../../clipboard";
import { ProviderLabel } from "../../components/provider-label";
import { ResourceAlertAction } from "../../components/resource-alerts";
import { useV4Adapter } from "../../data/adapters";
import { PageLoader } from "../../shell/project-gate";
import { accessLinks } from "../links";
import { useGo } from "../navigation";
import { useOrgPermission, useProjectPermission } from "../permissions";
import { AgentVaultIdentityDelegationSection } from "../product/agent-vault/delegation";
import { formatDateTime } from "../roles";
import { failed, saved, toast } from "../toast";
import { AccessRestricted, EditDetailsButton, Muted, RESTRICTED, projectPermission } from "../ui";
import { ProjectAccessExtras } from "./access-extras";
import { ProjectIdentityAuthSection } from "./identity-auth";
import {
  AssumePrivilegesDialog,
  DELETE_PROTECTED,
  IdentityRemovalDialog,
  identitySubject,
  isProjectManaged,
  ManagedByBadge,
  type ProjectIdentityMembership
} from "./identity-common";
import { IdentityRoleDetailsSection } from "./identity-roles";
import { PermissionAuditAction } from "./permission-audit-sheet";
import { accessLabel, accessNoun, STANDALONE_PRODUCTS } from "./product";
import { useProjectScope } from "./scope";

import styles from "./identity.module.css";

type MetadataDraft = { key: string; value: string; id: string };

const RouteLink = ({ href, children }: { href: string; children: ReactNode }) => {
  const go = useGo();
  return (
    <a
      href={href}
      onClick={(event: MouseEvent<HTMLAnchorElement>) => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
          return;
        event.preventDefault();
        go(href);
      }}
    >
      {children}
    </a>
  );
};

const EditIdentityDialog = ({
  projectId,
  identity,
  open,
  onOpenChange
}: {
  projectId: string;
  identity: Identity;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const update = useV4Adapter("access").useUpdateProjectManagedIdentity();
  const [name, setName] = useState(identity.name);
  const [protection, setProtection] = useState(identity.hasDeleteProtection);
  const [metadata, setMetadata] = useState<MetadataDraft[]>(() =>
    (identity.metadata ?? []).map((entry) => ({
      key: entry.key,
      value: entry.value,
      id: crypto.randomUUID()
    }))
  );
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);
  const setEntry = (id: string, patch: Partial<MetadataDraft>) =>
    setMetadata((current) =>
      current.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry))
    );
  const invalid =
    !name.trim() || metadata.some((entry) => !entry.key.trim() || !entry.value.trim());
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent pending={pending}>
        <DialogHeader>
          <DialogTitle>编辑项目身份</DialogTitle>
        </DialogHeader>
        <form
          id="edit-project-identity"
          onSubmit={async (event) => {
            event.preventDefault();
            setSubmitted(true);
            if (invalid) return;
            setPending(true);
            try {
              await update.mutateAsync({
                projectId,
                identityId: identity.id,
                name: name.trim(),
                hasDeleteProtection: protection,
                metadata: metadata.map(({ key, value }) => ({
                  key: key.trim(),
                  value: value.trim()
                }))
              });
              saved("Successfully updated machine identity");
              onOpenChange(false);
            } catch (error) {
              failed("Failed to update machine identity", error);
            } finally {
              setPending(false);
            }
          }}
        >
          <Stack gap={16}>
            <Field label="名称" error={submitted && !name.trim() ? "Required" : undefined}>
              <Input
                autoFocus
                placeholder="机器 1"
                autoComplete="off"
                name="project-identity-name"
                value={name}
                invalid={submitted && !name.trim()}
                onChange={(event) => setName(event.target.value)}
              />
            </Field>
            <Switch label="删除保护" checked={protection} onChange={setProtection} />
            <Stack gap={8}>
              <span className={styles.sectionLabel}>元数据</span>
              <div className={styles.metadataBox} data-empty={metadata.length ? undefined : ""}>
                {metadata.length === 0
                  ? "暂无元数据条目。请选择下方的“添加条目”来添加。"
                  : metadata.map((entry, index) => (
                      <div key={entry.id} className={styles.metadataRow}>
                        <div className={styles.metadataField}>
                          <Field
                            label={index === 0 ? "密钥" : undefined}
                            error={submitted && !entry.key.trim() ? "Required" : undefined}
                          >
                            <Input
                              aria-label="密钥"
                              value={entry.key}
                              invalid={submitted && !entry.key.trim()}
                              onChange={(event) => setEntry(entry.id, { key: event.target.value })}
                            />
                          </Field>
                        </div>
                        <div className={styles.metadataField}>
                          <Field
                            label={index === 0 ? "值" : undefined}
                            error={submitted && !entry.value.trim() ? "Required" : undefined}
                          >
                            <Input
                              aria-label="值"
                              value={entry.value}
                              invalid={submitted && !entry.value.trim()}
                              onChange={(event) =>
                                setEntry(entry.id, { value: event.target.value })
                              }
                            />
                          </Field>
                        </div>
                        <div className={styles.metadataRemove}>
                          <Button
                            type="button"
                            variant="danger-ghost"
                            icon="trash"
                            iconOnly
                            onClick={() =>
                              setMetadata((current) =>
                                current.filter((item) => item.id !== entry.id)
                              )
                            }
                          >
                            移除元数据条目
                          </Button>
                        </div>
                      </div>
                    ))}
              </div>
              <div>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  icon="plus"
                  onClick={() =>
                    setMetadata((current) => [
                      ...current,
                      { key: "", value: "", id: crypto.randomUUID() }
                    ])
                  }
                >
                  添加条目
                </Button>
              </div>
            </Stack>
          </Stack>
        </form>
        <DialogFooter>
          <Button
            variant="outline"
            disabledReason={pending ? "Wait for the update to finish" : undefined}
            onClick={() => onOpenChange(false)}
          >
            取消
          </Button>
          <Button variant="accent" type="submit" form="edit-project-identity" loading={pending}>
            更新
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const DetailsCard = ({
  membership,
  canEdit,
  onEdit
}: {
  membership: ProjectIdentityMembership;
  canEdit: boolean;
  onEdit: () => void;
}) => {
  const scope = useProjectScope();
  const { identity } = membership;
  const isOrgIdentity = !isProjectManaged(identity);
  const metadata = identity.metadata ?? [];
  return (
    <Card
      variant="framed"
      title="详情"
      action={
        isOrgIdentity ? undefined : (
          <EditDetailsButton label="编辑机器身份" allowed={canEdit} onClick={onEdit} />
        )
      }
    >
      <DataList
        variant="props"
        density="compact"
        items={[
          ["Name", identity.name],
          [
            "ID",
            <CopyValue key="id" value={identity.id} label="复制机器身份 ID">
              <code>{identity.id}</code>
            </CopyValue>
          ],
          ["Managed by", <ManagedByBadge key="managed" identity={identity} />],
          [
            "Metadata",
            metadata.length ? (
              <span key="metadata" className={styles.pairs}>
                {metadata.map((entry) => (
                  <span key={entry.id} className={styles.pair}>
                    <Badge tone="soft" mono>
                      {entry.key}
                    </Badge>
                    <Badge tone="outline" mono>
                      {entry.value}
                    </Badge>
                  </span>
                ))}
              </span>
            ) : (
              <Muted key="metadata">-</Muted>
            )
          ],
          [
            isOrgIdentity ? `Joined ${accessNoun(scope.projectType)}` : "Created",
            formatDateTime(membership.createdAt)
          ],
          ...(isOrgIdentity
            ? []
            : ([
                [
                  "Last login method",
                  membership.lastLoginAuthMethod ? (
                    <ProviderLabel
                      key="method"
                      kind="identity-auth"
                      value={membership.lastLoginAuthMethod}
                    />
                  ) : (
                    <Muted key="method">-</Muted>
                  )
                ],
                [
                  "Last logged in",
                  membership.lastLoginTime ? (
                    formatDateTime(membership.lastLoginTime)
                  ) : (
                    <Muted key="login">-</Muted>
                  )
                ],
                [
                  "Delete protection",
                  identity.hasDeleteProtection ? (
                    <Badge key="protection" tone="ok">
                      <Icon name="check" />
                      已启用
                    </Badge>
                  ) : (
                    <Badge key="protection" tone="outline">
                      <Icon icon={BanIcon} />
                      已禁用
                    </Badge>
                  )
                ]
              ] as [string, ReactNode][]))
        ]}
      />
    </Card>
  );
};

const OrgManagedAuthCard = ({ identity }: { identity: Identity }) => {
  const { permission } = useOrgPermission();
  return (
    <Card variant="framed" title="认证">
      <Alert tone="info" title="由组织托管的机器身份">
        {permission.can(OrgPermissionIdentityActions.Read, OrgPermissionSubjects.Identity) ? (
          <>
            {"如需更改，"}
            <Button variant="link" asChild>
              <RouteLink href={accessLinks.orgIdentity(identity.orgId, identity.id)}>
                前往组织访问控制
              </RouteLink>
            </Button>
            .
          </>
        ) : (
          "请联系组织管理员进行更改。"
        )}
      </Alert>
    </Card>
  );
};

const IdentityHeaderInsights = ({
  identity,
  canEdit
}: {
  identity: Identity;
  canEdit: boolean;
}) => {
  const scope = useProjectScope();
  return (
    <>
      <ResourceAlertAction
        resourceType={AlertResourceType.IdentityAuthentication}
        resourceId={identity.id}
        projectId={isProjectManaged(identity) ? scope.projectId : undefined}
        canEdit={canEdit}
        readOnly={!isProjectManaged(identity)}
      />
      {!STANDALONE_PRODUCTS.includes(scope.projectType) && (
        <PermissionAuditAction
          projectId={scope.projectId}
          projectType={scope.projectType}
          target={{ identityId: identity.id }}
          targetName={identity.name}
        />
      )}
    </>
  );
};

export const ProjectIdentityDetail = () => {
  const scope = useProjectScope();
  const { orgId, projectId } = scope;
  const { identityId = "" } = useParams({ strict: false });
  const go = useGo();
  const { permission, isPending: permissionPending } = useProjectPermission(projectId);
  const { data: membership, isPending } = useV4Adapter("access").useProjectIdentity(
    projectId,
    identityId,
    scope.projectType
  );
  const [editing, setEditing] = useState(false);
  const [assuming, setAssuming] = useState(false);
  const [removing, setRemoving] = useState(false);
  const listHref = accessLinks.project(scope, ProjectAccessControlTabs.Identities);

  const breadcrumb = [
    { label: accessLabel(scope.projectType, "machine identities"), link: go.link(listHref) }
  ];

  if (permissionPending || isPending) return <PageLoader label="正在加载机器身份" />;

  if (!permission.can(ProjectPermissionIdentityActions.Read, ProjectPermissionSub.Identity))
    return (
      <Stack gap={24}>
        <PageHeader breadcrumb={breadcrumb} title="机器身份" />
        <AccessRestricted
          missing={[
            projectPermission(ProjectPermissionIdentityActions.Read, ProjectPermissionSub.Identity)
          ]}
        />
      </Stack>
    );

  if (!membership)
    return (
      <Stack gap={24}>
        <PageHeader breadcrumb={breadcrumb} title="机器身份" />
        <EmptyState icon="search" title="未找到机器身份" />
      </Stack>
    );

  const { identity } = membership;
  const isProjectIdentity = isProjectManaged(identity);
  const deleteBlocked = isProjectIdentity && identity.hasDeleteProtection;
  const target = identitySubject(identity.id);
  const canEdit = permission.can(ProjectPermissionIdentityActions.Edit, target);
  const canDelete = permission.can(ProjectPermissionIdentityActions.Delete, target);
  const canAssume =
    supportsAssumePrivileges(scope.projectType) &&
    permission.can(ProjectPermissionIdentityActions.AssumePrivileges, target);

  return (
    <Stack gap={24}>
      <PageHeader
        breadcrumb={breadcrumb}
        title={identity.name}
        actions={
          <Inline gap={8}>
            <IdentityHeaderInsights identity={identity} canEdit={canEdit} />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" iconRight="more">
                  选项
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onSelect={async () => {
                    if (await copyText(identity.id))
                      toast({
                        tone: "neutral",
                        title: "机器身份 ID 已复制到剪贴板"
                      });
                  }}
                >
                  <Icon name="copy" />
                  复制机器身份 ID
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabledReason={canAssume ? undefined : RESTRICTED}
                  onSelect={() => setAssuming(true)}
                >
                  <Icon name="user" />
                  临时提权
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  disabledReason={
                    (!canDelete && RESTRICTED) || (deleteBlocked ? DELETE_PROTECTED : undefined)
                  }
                  onSelect={() => setRemoving(true)}
                >
                  {isProjectIdentity ? <Icon name="trash" /> : <Icon icon={UserRoundXIcon} />}
                  {isProjectIdentity
                    ? "删除机器身份"
                    : `从 ${accessNoun(scope.projectType)} 中移除`}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </Inline>
        }
      />
      <DetailLayout
        asideLabel="Details"
        aside={
          <DetailsCard membership={membership} canEdit={canEdit} onEdit={() => setEditing(true)} />
        }
      >
        <Stack gap={24}>
          {isProjectIdentity ? (
            <ProjectIdentityAuthSection identity={identity} projectId={projectId} />
          ) : (
            <OrgManagedAuthCard identity={identity} />
          )}
          {scope.projectType === ProjectType.AgentVault ? (
            <AgentVaultIdentityDelegationSection
              machineIdentityId={identity.id}
              machineIdentityName={identity.name}
            />
          ) : (
            <IdentityRoleDetailsSection projectId={projectId} membership={membership} />
          )}
          <ProjectAccessExtras
            projectId={projectId}
            projectType={scope.projectType}
            roles={membership.roles}
            target={{ type: "identity", identityId: identity.id, name: identity.name }}
          />
        </Stack>
      </DetailLayout>
      {editing && (
        <EditIdentityDialog
          projectId={projectId}
          identity={identity}
          open={editing}
          onOpenChange={setEditing}
        />
      )}
      <AssumePrivilegesDialog
        orgId={orgId}
        projectId={projectId}
        identityId={assuming ? identity.id : undefined}
        onOpenChange={setAssuming}
      />
      <IdentityRemovalDialog
        projectId={projectId}
        identity={removing ? identity : undefined}
        from="detail"
        onOpenChange={setRemoving}
        onDone={() => go(listHref)}
      />
    </Stack>
  );
};
