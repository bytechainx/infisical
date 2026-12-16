import { useId, useMemo, useState } from "react";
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
  FieldContent,
  FieldGroup,
  FieldLabel,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@app/components/v3";
import { useOrganization, useProject } from "@app/context";
import { useGetOrganizationGroups } from "@app/hooks/api/organization";
import { useListProjectIdentityMemberships } from "@app/hooks/api/projectIdentityMembership";
import { ProjectType } from "@app/hooks/api/projects/types";
import {
  SignerMemberRole,
  signerMemberRoleDescriptions,
  signerMemberRoleLabels,
  TSignerMember,
  useAddSignerGroupMember,
  useAddSignerIdentityMember,
  useAddSignerUserMembers
} from "@app/hooks/api/signers";
import { useGetOrgUsers } from "@app/hooks/api/users";
import { useDiscardChangesGuard } from "@app/hooks/useDiscardChangesGuard";

type Props = {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  signerId: string;
  existingMembers: TSignerMember[];
};

type Kind = "user" | "identity" | "group";

type Option = { value: string; label: string };

export const AddSignerMemberModal = ({
  isOpen,
  onOpenChange,
  signerId,
  existingMembers
}: Props) => {
  const formId = useId();
  const memberId = useId();
  const { currentOrg } = useOrganization();
  const { currentProject } = useProject();
  const orgId = currentOrg?.id ?? "";
  const projectId = currentProject?.id ?? "";

  const [kind, setKind] = useState<Kind>("user");
  const [selectedUsers, setSelectedUsers] = useState<Option[]>([]);
  const [selectedIdentities, setSelectedIdentities] = useState<Option[]>([]);
  const [selectedGroups, setSelectedGroups] = useState<Option[]>([]);
  const [role, setRole] = useState<SignerMemberRole>(SignerMemberRole.Operator);
  const [submitting, setSubmitting] = useState(false);

  const usersQuery = useGetOrgUsers(orgId);
  const projectIdentitiesQuery = useListProjectIdentityMemberships({
    projectId,
    projectType: ProjectType.CertificateManager,
    limit: 1000
  });
  const groupsQuery = useGetOrganizationGroups(orgId);

  const addUserMembers = useAddSignerUserMembers();
  const addIdentityMember = useAddSignerIdentityMember();
  const addGroupMember = useAddSignerGroupMember();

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
    return (usersQuery.data ?? [])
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
    return (projectIdentitiesQuery.data?.identityMemberships ?? [])
      .filter((im) => !taken.has(`identity:${im.identity.id}`))
      .map((im) => ({ value: im.identity.id, label: im.identity.name }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [projectIdentitiesQuery.data, taken]);

  const groupOptions: Option[] = useMemo(() => {
    return (groupsQuery.data ?? [])
      .filter((g) => !taken.has(`group:${g.id}`))
      .map((g) => ({ value: g.id, label: g.name }));
  }, [groupsQuery.data, taken]);

  const reset = () => {
    setKind("user");
    setSelectedUsers([]);
    setSelectedIdentities([]);
    setSelectedGroups([]);
    setRole(SignerMemberRole.Operator);
  };

  const close = () => {
    reset();
    onOpenChange(false);
  };
  const { confirmDiscard, isDiscardDialogOpen, requestDiscard, setIsDiscardDialogOpen } =
    useDiscardChangesGuard({
      isDirty:
        kind !== "user" ||
        selectedUsers.length > 0 ||
        selectedIdentities.length > 0 ||
        selectedGroups.length > 0 ||
        role !== SignerMemberRole.Operator,
      onDiscard: close
    });
  const handleClose = (open: boolean) => {
    if (submitting) return;
    if (open) onOpenChange(true);
    else requestDiscard();
  };

  const onSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      if (kind === "user" && selectedUsers.length > 0) {
        await addUserMembers.mutateAsync({
          signerId,
          userIds: selectedUsers.map((u) => u.value),
          emails: [],
          role
        });
      }
      if (kind === "identity" && selectedIdentities.length > 0) {
        await Promise.all(
          selectedIdentities.map((identity) =>
            addIdentityMember.mutateAsync({ signerId, identityId: identity.value, role })
          )
        );
        createNotification({ type: "success", text: "已添加成员" });
      }
      if (kind === "group" && selectedGroups.length > 0) {
        await Promise.all(
          selectedGroups.map((group) =>
            addGroupMember.mutateAsync({ signerId, groupId: group.value, role })
          )
        );
        createNotification({ type: "success", text: "已添加成员" });
      }
      close();
    } catch (err) {
      createNotification({
        type: "error",
        text: err instanceof Error ? err.message : "添加成员失败"
      });
    } finally {
      setSubmitting(false);
    }
  };

  const valueForKind =
    // eslint-disable-next-line no-nested-ternary
    kind === "user" ? selectedUsers : kind === "identity" ? selectedIdentities : selectedGroups;

  const optionsForKind =
    // eslint-disable-next-line no-nested-ternary
    kind === "user" ? userOptions : kind === "identity" ? identityOptions : groupOptions;

  const setSelected = (next: Option[]) => {
    if (kind === "user") setSelectedUsers(next);
    else if (kind === "identity") setSelectedIdentities(next);
    else setSelectedGroups(next);
  };
  const selectionLabel = { user: "users", identity: "identities", group: "groups" }[kind];
  const isLoading = {
    user: usersQuery.isPending,
    identity: projectIdentitiesQuery.isPending,
    group: groupsQuery.isPending
  }[kind];

  return (
    <>
      <Dialog open={isOpen} onOpenChange={handleClose}>
        <DialogContent className="max-w-xl" isPending={submitting}>
          <DialogHeader>
            <DialogTitle>添加成员</DialogTitle>
            <DialogDescription>
              选择现有组织成员、机器身份或用户组以关联到此签名者。
            </DialogDescription>
          </DialogHeader>

          <DialogBody>
            <form
              id={formId}
              onSubmit={(event) => {
                event.preventDefault();
                onSubmit();
              }}
            >
              <fieldset disabled={submitting}>
                <FieldGroup>
                  <ButtonGroup className="w-full">
                    {[
                      { value: "user" as const, label: "用户", icon: UserIcon },
                      {
                        value: "identity" as const,
                        label: "机器身份",
                        icon: HardDriveIcon
                      },
                      { value: "group" as const, label: "组", icon: UsersIcon }
                    ].map((opt) => {
                      const Icon = opt.icon;
                      return (
                        <Button
                          key={opt.value}
                          variant={kind === opt.value ? "project" : "outline"}
                          onClick={() => setKind(opt.value)}
                          className="flex-1"
                        >
                          <Icon className="h-3.5 w-3.5" />
                          <span>{opt.label}</span>
                        </Button>
                      );
                    })}
                  </ButtonGroup>

                  <Field>
                    <FieldLabel htmlFor={memberId}>选择 {selectionLabel}</FieldLabel>
                    <FieldContent>
                      <Combobox
                        key={kind}
                        id={memberId}
                        multiple
                        options={optionsForKind}
                        getOptionValue={(option) => option.value}
                        getOptionLabel={(option) => option.label}
                        includeMissingSelectedOptions={false}
                        value={valueForKind}
                        onValueChange={setSelected}
                        isDisabled={submitting}
                        isLoading={isLoading}
                        placeholder="Pick..."
                      />
                    </FieldContent>
                  </Field>

                  <Field>
                    <FieldLabel>角色</FieldLabel>
                    <FieldContent>
                      <Select value={role} onValueChange={(v) => setRole(v as SignerMemberRole)}>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent position="popper" align="start" sideOffset={4}>
                          {Object.values(SignerMemberRole).map((r) => (
                            <SelectItem
                              key={r}
                              value={r}
                              description={signerMemberRoleDescriptions[r]}
                            >
                              {signerMemberRoleLabels[r]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FieldContent>
                  </Field>
                </FieldGroup>
              </fieldset>
            </form>
          </DialogBody>

          <DialogFooter>
            <Button variant="ghost" onClick={() => handleClose(false)} isDisabled={submitting}>
              取消
            </Button>
            <Button type="submit" form={formId} variant="project" isPending={submitting}>
              添加成员
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <DiscardChangesAlertDialog
        open={isDiscardDialogOpen}
        onOpenChange={setIsDiscardDialogOpen}
        onDiscard={confirmDiscard}
        title="放弃更改？"
        description="您选择的成员和角色将会丢失。"
      />
    </>
  );
};
