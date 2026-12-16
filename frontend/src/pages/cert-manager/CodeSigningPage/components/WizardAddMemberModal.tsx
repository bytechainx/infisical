import { useEffect, useId, useState } from "react";
import { HardDriveIcon, UserIcon, UsersIcon } from "lucide-react";

import {
  Button,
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
import {
  SignerMemberRole,
  signerMemberRoleDescriptions,
  signerMemberRoleLabels
} from "@app/hooks/api/signers";
import { useDiscardChangesGuard } from "@app/hooks/useDiscardChangesGuard";

export type WizardMemberKind = "user" | "identity" | "group";
type Option = { value: string; label: string };

type Props = {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  userOptions: Option[];
  identityOptions: Option[];
  groupOptions: Option[];
  isUsersLoading: boolean;
  isIdentitiesLoading: boolean;
  isGroupsLoading: boolean;
  takenKeys: Set<string>;
  onAdd: (member: {
    kind: WizardMemberKind;
    id: string;
    label: string;
    role: SignerMemberRole;
  }) => void;
};

const KIND_LABEL: Record<WizardMemberKind, string> = {
  user: "User",
  identity: "Machine Identity",
  group: "Group"
};

export const WizardAddMemberModal = ({
  isOpen,
  onOpenChange,
  userOptions,
  identityOptions,
  groupOptions,
  isUsersLoading,
  isIdentitiesLoading,
  isGroupsLoading,
  takenKeys,
  onAdd
}: Props) => {
  const formId = useId();
  const memberId = useId();
  const [kind, setKind] = useState<WizardMemberKind>("user");
  const [member, setMember] = useState<Option | null>(null);
  const [role, setRole] = useState<SignerMemberRole>(SignerMemberRole.Operator);
  const { confirmDiscard, isDiscardDialogOpen, requestDiscard, setIsDiscardDialogOpen } =
    useDiscardChangesGuard({
      isDirty: kind !== "user" || member !== null || role !== SignerMemberRole.Operator,
      onDiscard: () => onOpenChange(false)
    });

  useEffect(() => {
    if (!isOpen) {
      setKind("user");
      setMember(null);
      setRole(SignerMemberRole.Operator);
    }
  }, [isOpen]);

  const optionsByKind: Record<WizardMemberKind, Option[]> = {
    user: userOptions,
    identity: identityOptions,
    group: groupOptions
  };
  const loadingByKind: Record<WizardMemberKind, boolean> = {
    user: isUsersLoading,
    identity: isIdentitiesLoading,
    group: isGroupsLoading
  };
  // eslint-disable-next-line no-nested-ternary
  const Icon = kind === "user" ? UserIcon : kind === "identity" ? HardDriveIcon : UsersIcon;

  const filteredOptions = optionsByKind[kind].filter((o) => !takenKeys.has(`${kind}:${o.value}`));

  const handleAdd = () => {
    if (!member) return;
    onAdd({ kind, id: member.value, label: member.label, role });
    onOpenChange(false);
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={(open) => (open ? onOpenChange(true) : requestDiscard())}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>添加成员</DialogTitle>
            <DialogDescription>
              选择用户、机器身份或用户组，以及其在该签名者上应拥有的角色。
            </DialogDescription>
          </DialogHeader>

          <DialogBody>
            <form
              id={formId}
              onSubmit={(event) => {
                event.preventDefault();
                handleAdd();
              }}
            >
              <FieldGroup>
                <Field>
                  <FieldLabel>类型</FieldLabel>
                  <FieldContent>
                    <Select
                      value={kind}
                      onValueChange={(v) => {
                        setKind(v as WizardMemberKind);
                        setMember(null);
                      }}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(["user", "identity", "group"] as WizardMemberKind[]).map((k) => (
                          <SelectItem key={k} value={k}>
                            <span className="flex items-center gap-2">
                              {/* eslint-disable-next-line no-nested-ternary */}
                              {k === "user" ? (
                                <UserIcon className="h-3.5 w-3.5" />
                              ) : k === "identity" ? (
                                <HardDriveIcon className="h-3.5 w-3.5" />
                              ) : (
                                <UsersIcon className="h-3.5 w-3.5" />
                              )}
                              {KIND_LABEL[k]}
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FieldContent>
                </Field>

                <Field>
                  <FieldLabel htmlFor={memberId}>{KIND_LABEL[kind]}</FieldLabel>
                  <FieldContent>
                    <Combobox
                      key={kind}
                      id={memberId}
                      isLoading={loadingByKind[kind]}
                      options={filteredOptions}
                      getOptionValue={(option) => option.value}
                      getOptionLabel={(option) => option.label}
                      includeMissingSelectedOptions={false}
                      value={member}
                      onValueChange={setMember}
                      placeholder={`选择 ${KIND_LABEL[kind].toLowerCase()}...`}
                      emptyMessage={`没有可用的 ${KIND_LABEL[kind].toLowerCase()} — 它们可能已被添加。`}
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
            </form>
          </DialogBody>

          <DialogFooter>
            <Button variant="ghost" onClick={requestDiscard}>
              取消
            </Button>
            <Button type="submit" form={formId} variant="project" isDisabled={!member}>
              <Icon className="h-3.5 w-3.5" />
              <span>添加到签名者</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <DiscardChangesAlertDialog
        open={isDiscardDialogOpen}
        onOpenChange={setIsDiscardDialogOpen}
        onDiscard={confirmDiscard}
        title="放弃更改？"
        description="您选择的成员和角色将丢失。"
      />
    </>
  );
};
