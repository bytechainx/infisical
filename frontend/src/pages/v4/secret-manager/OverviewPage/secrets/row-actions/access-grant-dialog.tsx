import { useRef, useState } from "react";
import { useDiscardChangesGuard } from "@infisical/cipher/hooks/use-discard-changes-guard";
import { DiscardChangesAlertDialog } from "@infisical/cipher/ui/alert-dialog";
import { Combobox } from "@infisical/cipher/ui/combobox";
import { Field } from "@infisical/cipher/ui/field";
import { Stack } from "@infisical/cipher/ui/layout";
import { MultiSelect } from "@infisical/cipher/ui/multi-select";
import { MultiStep } from "@infisical/cipher/ui/multi-step";

import {
  ProjectPermissionSecretActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import { ProjectType } from "@app/hooks/api/projects/types";

import { useOrgId } from "../../../../access/permissions";
import { readableFailure, saved } from "../../../../access/toast";
import { useV4Adapter } from "../../../../data/adapters";
import { useV4Session } from "../../../../data/session/contract";
import type { Secret } from "../../secrets-model";

const ACTION_OPTIONS = [
  { value: ProjectPermissionSecretActions.DescribeSecret, label: "描述" },
  { value: ProjectPermissionSecretActions.ReadValue, label: "读取值" },
  { value: ProjectPermissionSecretActions.Create, label: "创建" },
  { value: ProjectPermissionSecretActions.Edit, label: "编辑" },
  { value: ProjectPermissionSecretActions.Delete, label: "删除" }
];
const DEFAULT_ACTIONS: string[] = [
  ProjectPermissionSecretActions.DescribeSecret,
  ProjectPermissionSecretActions.ReadValue
];
const PARENT = "parent:";

const nameOf = (user: { firstName?: string | null; lastName?: string | null }) =>
  [user.firstName, user.lastName].filter(Boolean).join(" ");

export function GrantAccessDialog({
  secret,
  canAddParentOrgUsers,
  onClose
}: {
  secret: Secret;
  canAddParentOrgUsers: boolean;
  onClose: () => void;
}) {
  const orgId = useOrgId();
  const { organization } = useV4Session();
  const access = useV4Adapter("access");
  const secrets = useV4Adapter("secrets");
  const available = access.useAvailableProjectUsers(secret.project, ProjectType.SecretManager);
  const parentUsers = secrets.useAvailableParentOrgUsers(canAddParentOrgUsers);
  const org = access.useOrganization(orgId);
  const addUsers = access.useAddProjectUsers();
  const inviteUsers = access.useInviteOrgUsers();
  const createPrivilege = secrets.useCreateUserPrivilege();
  const [users, setUsers] = useState<string[]>([]);
  const [actions, setActions] = useState<string[]>(DEFAULT_ACTIONS);
  const submitting = useRef(false);
  const pendingGrants = useRef<{ key: string; ids: string[] }>(undefined);
  const { requestDiscard, discardDialogProps } = useDiscardChangesGuard({
    isDirty: users.length > 0,
    onDiscard: onClose
  });

  const options = [
    ...(available.data ?? []).map((user) => ({
      value: user.username,
      label: nameOf(user) || user.email || user.username,
      meta: user.username,
      group: organization.isSubOrganization ? "Sub-organization users" : "Organization users"
    })),
    ...(canAddParentOrgUsers ? (parentUsers.data ?? []) : []).map((user) => ({
      value: `${PARENT}${user.username}`,
      label: nameOf(user) || user.username,
      meta: user.username,
      group: "Organization users"
    }))
  ];
  const parentPicked = users.filter((value) => value.startsWith(PARENT));

  const addMemberships = async (usernames: string[]) => {
    if (parentPicked.length) {
      const picked = new Set(parentPicked);
      const emails = (parentUsers.data ?? [])
        .filter((user) => picked.has(`${PARENT}${user.username}`))
        .map((user) => user.email ?? user.username);
      await inviteUsers
        .mutateAsync({
          organizationId: orgId,
          inviteeEmails: emails,
          organizationRoleSlug: org.data?.defaultMembershipRole ?? "member"
        })
        .catch(readableFailure("Couldn't add the users to this organization."));
    }
    const result = (await addUsers
      .mutateAsync({
        projectId: secret.project,
        orgId,
        projectType: ProjectType.SecretManager,
        usernames,
        roleSlugs: ["no-access"]
      })
      .catch(readableFailure("Couldn't add the users to this project."))) as {
      memberships?: { id: string }[];
    };
    return (result.memberships ?? []).map((membership) => membership.id);
  };

  const submit = async () => {
    submitting.current = true;
    try {
      const usernames = users.map((value) => value.replace(PARENT, ""));
      const key = usernames.join("\n");
      const ids =
        pendingGrants.current?.key === key
          ? pendingGrants.current.ids
          : await addMemberships(usernames);
      const results = await Promise.allSettled(
        ids.map((projectMembershipId) =>
          createPrivilege.mutateAsync({
            projectMembershipId,
            type: { isTemporary: false },
            permissions: [
              {
                action: actions,
                subject: ProjectPermissionSub.Secrets,
                conditions: {
                  environment: secret.environment,
                  secretPath: secret.path,
                  secretName: { $eq: secret.name }
                }
              }
            ]
          })
        )
      );
      const rejected = results.find(
        (result): result is PromiseRejectedResult => result.status === "rejected"
      );
      if (rejected) {
        pendingGrants.current = {
          key,
          ids: ids.filter((_, index) => results[index].status === "rejected")
        };
        readableFailure("Couldn't grant access to this secret.")(rejected.reason);
      }
      pendingGrants.current = undefined;
      saved(
        `Granted ${users.length} ${users.length === 1 ? "user" : "users"} access to this secret`
      );
      onClose();
    } finally {
      submitting.current = false;
    }
  };

  let disabledReason: string | undefined;
  if (!users.length) disabledReason = "Select users to grant access";
  else if (!actions.length) disabledReason = "Select at least one permission";

  return (
    <>
      <MultiStep
        variant="dialog"
        completeVariant="accent"
        title="授予组织用户访问权限"
        open
        onOpenChange={(next) => {
          if (next || submitting.current) return;
          requestDiscard();
        }}
        completeLabel={users.length > 1 ? `Grant ${users.length} users access` : "Grant access"}
        onComplete={submit}
        steps={[
          {
            title: "访问",
            disabledReason,
            content: (
              <Stack gap={16}>
                <Field label="用户">
                  <Combobox
                    multiple
                    label="用户"
                    placeholder="搜索用户..."
                    emptyText={available.isPending ? "加载中" : "没有可添加的用户。"}
                    options={options}
                    value={users}
                    onChange={setUsers}
                  />
                </Field>
                <Field
                  label="授予访问权限"
                  description={
                    parentPicked.length
                      ? `${parentPicked.length} ${parentPicked.length === 1 ? "user" : "users"} 将首先添加到此子组织中。`
                      : undefined
                  }
                >
                  <MultiSelect
                    label="授予访问权限"
                    placeholder="选择权限..."
                    options={ACTION_OPTIONS}
                    value={actions}
                    onChange={setActions}
                  />
                </Field>
              </Stack>
            )
          }
        ]}
      />
      <DiscardChangesAlertDialog
        {...discardDialogProps}
        description="您选择的用户将会丢失。"
      />
    </>
  );
}
