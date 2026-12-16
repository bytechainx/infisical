import { useId, useMemo, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { HardDriveIcon, UserIcon, UsersIcon } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  Button,
  ButtonGroup,
  Combobox,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DiscardChangesAlertDialog,
  Field,
  FieldLabel
} from "@app/components/v3";
import { apiRequest } from "@app/config/request";
import { useProject } from "@app/context";
import {
  TPkiApplicationMember,
  useAddPkiApplicationMember,
  useAddPkiApplicationUserMembers
} from "@app/hooks/api/pkiApplications";
import { useListProjectIdentityMemberships } from "@app/hooks/api/projectIdentityMembership";
import { useGetWorkspaceUsers, useListWorkspaceGroups } from "@app/hooks/api/projects/queries";
import { ProjectType } from "@app/hooks/api/projects/types";
import { useDiscardChangesGuard } from "@app/hooks/useDiscardChangesGuard";

type ActorType = "user" | "identity" | "group";

type Props = {
  applicationId: string;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  existingMembers: TPkiApplicationMember[];
};

type Option = { value: string; label: string };

type AppRoleOption = { slug: string; name: string; description?: string };

const APP_ROLES: AppRoleOption[] = [
  {
    slug: "admin",
    name: "Admin",
    description: "管理此应用程序的成员、配置文件和审批策略。"
  },
  {
    slug: "operator",
    name: "Operator",
    description: "为此应用颁发证书并提交审批请求。"
  },
  {
    slug: "auditor",
    name: "Auditor",
    description: "查看此应用的证书、成员和活动。"
  }
];

const runSequential = async <T,>(items: T[], fn: (item: T) => Promise<void>): Promise<void> => {
  await items.reduce<Promise<void>>(async (prev, item) => {
    await prev;
    await fn(item);
  }, Promise.resolve());
};

const NoUserOptions = () => (
  <p>
    无匹配的成员。请先在“访问控制”页面为用户授予访问权限，然后返回此处将其关联到此应用。
  </p>
);

const NoIdentityOptions = () => (
  <p>
    无匹配的身份。请先在“访问控制”页面为机器身份授予访问权限，然后返回此处将其关联到此应用。
  </p>
);

const NoGroupOptions = () => (
  <p>
    无匹配的用户组。请先在“访问控制”页面为用户组授予访问权限，然后返回此处将其关联到此应用。
  </p>
);

export const AddApplicationMemberModal = ({
  applicationId,
  isOpen,
  onOpenChange,
  existingMembers
}: Props) => {
  const memberSelectId = useId();
  const roleSelectId = useId();
  const { currentProject } = useProject();
  const projectId = currentProject?.id ?? "";

  const [type, setType] = useState<ActorType>("user");
  const [selectedUsers, setSelectedUsers] = useState<Option[]>([]);
  const [selectedIdentities, setSelectedIdentities] = useState<Option[]>([]);
  const [selectedGroups, setSelectedGroups] = useState<Option[]>([]);
  const [role, setRole] = useState("operator");
  const [submitting, setSubmitting] = useState(false);

  // includeGroupMembers so users who only have project access via a group still appear.
  const usersQuery = useGetWorkspaceUsers(projectId, true);
  const identitiesQuery = useListProjectIdentityMemberships({
    projectId,
    projectType: ProjectType.CertificateManager,
    limit: 1000
  });
  const groupsQuery = useListWorkspaceGroups(projectId, ProjectType.CertificateManager);

  const projectGroups = groupsQuery.data ?? [];
  const groupIdentityQueries = useQueries({
    queries: projectGroups.map((gm) => ({
      queryKey: ["pki-application-add-member", "group-identities", gm.group.id],
      enabled: isOpen,
      queryFn: async () => {
        const { data } = await apiRequest.get<{
          machineIdentities: { id: string; name: string }[];
        }>(`/api/v1/groups/${gm.group.id}/machine-identities`, {
          params: { offset: 0, limit: 1000 }
        });
        return data.machineIdentities;
      }
    }))
  });
  const groupIdentities = groupIdentityQueries.flatMap((q) => q.data ?? []);

  const addMember = useAddPkiApplicationMember();
  const addUserMembers = useAddPkiApplicationUserMembers();

  const taken = useMemo(() => {
    const set = new Set<string>();
    existingMembers.forEach((m) => {
      if (m.actorUserId) set.add(`user:${m.actorUserId}`);
      if (m.actorIdentityId) set.add(`identity:${m.actorIdentityId}`);
      if (m.actorGroupId) set.add(`group:${m.actorGroupId}`);
    });
    return set;
  }, [existingMembers]);

  const userOptions: Option[] = useMemo(() => {
    const users = usersQuery.data ?? [];
    return users
      .filter((u) => !taken.has(`user:${u.user.id}`))
      .map((u) => ({
        value: u.user.id,
        label:
          [u.user.firstName, u.user.lastName].filter(Boolean).join(" ").trim() ||
          u.user.username ||
          u.user.email ||
          u.user.id
      }));
  }, [usersQuery.data, taken]);

  const identityOptions: Option[] = useMemo(() => {
    const byId = new Map<string, Option>();
    (identitiesQuery.data?.identityMemberships ?? []).forEach((im) => {
      if (!taken.has(`identity:${im.identity.id}`)) {
        byId.set(im.identity.id, { value: im.identity.id, label: im.identity.name });
      }
    });
    groupIdentities.forEach((i) => {
      if (!taken.has(`identity:${i.id}`) && !byId.has(i.id)) {
        byId.set(i.id, { value: i.id, label: i.name });
      }
    });
    return Array.from(byId.values());
  }, [identitiesQuery.data, groupIdentities, taken]);

  const groupOptions: Option[] = useMemo(() => {
    const memberships = groupsQuery.data ?? [];
    return memberships
      .filter((gm) => !taken.has(`group:${gm.group.id}`))
      .map((gm) => ({ value: gm.group.id, label: gm.group.name }));
  }, [groupsQuery.data, taken]);

  const reset = () => {
    setType("user");
    setSelectedUsers([]);
    setSelectedIdentities([]);
    setSelectedGroups([]);
    setRole("operator");
  };

  const handleTypeChange = (next: ActorType) => {
    if (next === type) return;
    setSelectedUsers([]);
    setSelectedIdentities([]);
    setSelectedGroups([]);
    setType(next);
  };

  const handleClose = (open: boolean) => {
    if (!open) reset();
    onOpenChange(open);
  };

  const submitUsers = async () => {
    if (selectedUsers.length === 0) return;
    const userIds = selectedUsers.map((u) => u.value);

    const result = await addUserMembers.mutateAsync({
      applicationId,
      userIds,
      emails: [],
      role
    });

    if (result.unresolved.length > 0) {
      const labelById = new Map(selectedUsers.map((u) => [u.value, u.label]));
      const names = result.unresolved.map((id) => labelById.get(id) ?? id);
      createNotification({
        type: "warning",
        text: `无法添加 ${names.length === 1 ? "this user" : "these users"}：${names.join(", ")}。请在访问控制页面为其授予权限后重试。`
      });
    }
  };

  const submitIdentities = async () => {
    if (selectedIdentities.length === 0) return;
    await runSequential(selectedIdentities, async (item) => {
      await addMember.mutateAsync({ applicationId, kind: "identity", memberId: item.value, role });
    });
  };

  const submitGroups = async () => {
    if (selectedGroups.length === 0) return;
    await runSequential(selectedGroups, async (item) => {
      await addMember.mutateAsync({ applicationId, kind: "group", memberId: item.value, role });
    });
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      if (type === "user") await submitUsers();
      if (type === "identity") await submitIdentities();
      if (type === "group") await submitGroups();
      createNotification({ type: "success", text: "已添加成员" });
      handleClose(false);
    } catch (err) {
      createNotification({
        type: "error",
        text: err instanceof Error ? err.message : "添加成员失败"
      });
    } finally {
      setSubmitting(false);
    }
  };

  const TYPE_OPTIONS: { value: ActorType; label: string; icon: typeof UserIcon }[] = [
    { value: "user", label: "用户", icon: UserIcon },
    { value: "identity", label: "机器身份", icon: HardDriveIcon },
    { value: "group", label: "组", icon: UsersIcon }
  ];

  const selectedByType: Record<ActorType, number> = {
    user: selectedUsers.length,
    identity: selectedIdentities.length,
    group: selectedGroups.length
  };
  const selectedCount = selectedByType[type];
  const { requestDiscard, confirmDiscard, isDiscardDialogOpen, setIsDiscardDialogOpen } =
    useDiscardChangesGuard({
      isDirty: selectedCount > 0 || role !== "operator",
      onDiscard: () => handleClose(false)
    });

  return (
    <>
      <Dialog
        open={isOpen}
        onOpenChange={(open) => {
          if (open) handleClose(true);
          else requestDiscard();
        }}
      >
        <DialogContent isPending={submitting}>
          <DialogHeader>
            <DialogTitle>添加成员</DialogTitle>
            <DialogDescription>
              授予对此应用的访问权限。选择现有成员、身份或用户组进行关联。新成员必须先从“访问控制”页面获得访问权限。
            </DialogDescription>
          </DialogHeader>

          <form
            className="flex min-h-0 flex-1 flex-col gap-6"
            onSubmit={(event) => {
              event.preventDefault();
              if (selectedCount > 0 && !submitting) handleSubmit();
            }}
          >
            <DialogBody>
              <fieldset disabled={submitting} className="min-w-0 space-y-4">
                <ButtonGroup className="w-full">
                  {TYPE_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const active = type === opt.value;
                    return (
                      <Button
                        key={opt.value}
                        type="button"
                        variant={active ? "project" : "outline"}
                        size="sm"
                        className="flex-1"
                        onClick={() => handleTypeChange(opt.value)}
                        aria-pressed={active}
                      >
                        <Icon />
                        {opt.label}
                      </Button>
                    );
                  })}
                </ButtonGroup>

                {type === "user" && (
                  <Field>
                    <FieldLabel htmlFor={memberSelectId}>用户</FieldLabel>
                    <Combobox
                      id={memberSelectId}
                      multiple
                      isLoading={usersQuery.isPending}
                      options={userOptions}
                      value={selectedUsers}
                      onValueChange={setSelectedUsers}
                      getOptionValue={(option) => option.value}
                      getOptionLabel={(option) => option.label}
                      placeholder="选择现有成员..."
                      emptyMessage={<NoUserOptions />}
                    />
                  </Field>
                )}

                {type === "identity" && (
                  <Field>
                    <FieldLabel htmlFor={memberSelectId}>机器身份</FieldLabel>
                    <Combobox
                      id={memberSelectId}
                      multiple
                      isLoading={identitiesQuery.isPending}
                      options={identityOptions}
                      value={selectedIdentities}
                      onValueChange={setSelectedIdentities}
                      getOptionValue={(option) => option.value}
                      getOptionLabel={(option) => option.label}
                      placeholder="选择现有身份..."
                      emptyMessage={<NoIdentityOptions />}
                    />
                  </Field>
                )}

                {type === "group" && (
                  <Field>
                    <FieldLabel htmlFor={memberSelectId}>组</FieldLabel>
                    <Combobox
                      id={memberSelectId}
                      multiple
                      isLoading={groupsQuery.isPending}
                      options={groupOptions}
                      value={selectedGroups}
                      onValueChange={setSelectedGroups}
                      getOptionValue={(option) => option.value}
                      getOptionLabel={(option) => option.label}
                      placeholder="选择用户组..."
                      emptyMessage={<NoGroupOptions />}
                    />
                  </Field>
                )}

                <Field>
                  <FieldLabel htmlFor={roleSelectId}>角色</FieldLabel>
                  <Combobox
                    id={roleSelectId}
                    options={APP_ROLES}
                    value={APP_ROLES.find((r) => r.slug === role) ?? null}
                    onValueChange={(next) => setRole(next.slug)}
                    getOptionValue={(option) => option.slug}
                    getOptionLabel={(option) => option.name}
                    renderOption={(option) => (
                      <div className="flex flex-col gap-1">
                        <span>{option.name}</span>
                        <span className="text-xs text-muted">{option.description}</span>
                      </div>
                    )}
                    isClearable={false}
                  />
                </Field>
              </fieldset>
            </DialogBody>

            <DialogFooter>
              <Button variant="ghost" isDisabled={submitting} onClick={requestDiscard}>
                取消
              </Button>
              <Button
                variant="project"
                isDisabled={selectedCount === 0 || submitting}
                isPending={submitting}
                type="submit"
              >
                添加成员{selectedCount > 1 ? "s" : ""}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <DiscardChangesAlertDialog
        open={isDiscardDialogOpen}
        onOpenChange={setIsDiscardDialogOpen}
        onDiscard={confirmDiscard}
        title="确定要放弃成员更改吗？"
        description="您待处理的成员选择将丢失。"
      />
    </>
  );
};
