import { useRef, useState } from "react";
import { useDiscardChangesGuard } from "@infisical/cipher/hooks/use-discard-changes-guard";
import { DiscardChangesAlertDialog } from "@infisical/cipher/ui/alert-dialog";
import { Combobox } from "@infisical/cipher/ui/combobox";
import { Field } from "@infisical/cipher/ui/field";
import { Stack } from "@infisical/cipher/ui/layout";
import { MultiStep } from "@infisical/cipher/ui/multi-step";
import { Tabs } from "@infisical/cipher/ui/tabs";

import { SignerMemberRole } from "@app/hooks/api/signers/types";

import { readableFailure } from "../../access/toast";
import { RoleSelect } from "../../components/role-select";
import { useV4Adapter } from "../../data/adapters";
import { SIGNER_MEMBER_KINDS, SIGNER_ROLE_OPTIONS, type SignerMemberKind } from "./signer-shared";

export type PickedSignerMembers = {
  kind: SignerMemberKind;
  members: { id: string; label: string }[];
  role: SignerMemberRole;
};

export const SignerAddMemberDialog = ({
  orgId,
  projectId,
  taken,
  excludeUserId,
  onSubmit,
  onClose
}: {
  orgId: string;
  projectId: string;
  taken: Set<string>;
  excludeUserId?: string;
  onSubmit: (picked: PickedSignerMembers) => Promise<void> | void;
  onClose: () => void;
}) => {
  const candidates = useV4Adapter("codeSigning").useMemberCandidates(orgId, projectId, true);
  const [kind, setKind] = useState<SignerMemberKind>("user");
  const [selected, setSelected] = useState<string[]>([]);
  const [role, setRole] = useState<SignerMemberRole>(SignerMemberRole.Operator);
  const submitting = useRef(false);
  const { requestDiscard, discardDialogProps } = useDiscardChangesGuard({
    isDirty: selected.length > 0 || role !== SignerMemberRole.Operator,
    onDiscard: onClose
  });
  const pool = {
    user: candidates.users,
    identity: candidates.identities,
    group: candidates.groups
  }[kind];
  const options = (pool.data ?? []).filter(
    (option) =>
      !taken.has(`${kind}:${option.value}`) && !(kind === "user" && option.value === excludeUserId)
  );
  const current =
    SIGNER_MEMBER_KINDS.find((entry) => entry.value === kind) ?? SIGNER_MEMBER_KINDS[0];

  const submit = async () => {
    submitting.current = true;
    try {
      await Promise.resolve(
        onSubmit({
          kind,
          role,
          members: selected.map((id) => ({
            id,
            label: options.find((option) => option.value === id)?.label ?? id
          }))
        })
      ).catch(readableFailure("Couldn't add the members."));
      onClose();
    } finally {
      submitting.current = false;
    }
  };

  return (
    <>
      <MultiStep
        variant="dialog"
        completeVariant="accent"
        title="添加成员"
        description="选择用户、机器身份或用户组，以及其在该签名者上获得的角色。"
        open
        onOpenChange={(next) => {
          if (next || submitting.current) return;
          requestDiscard();
        }}
        completeLabel={selected.length > 1 ? `Add ${selected.length} members` : "Add member"}
        onComplete={submit}
        steps={[
          {
            title: "成员",
            disabledReason: selected.length
              ? undefined
              : `Select ${current.label.toLowerCase()} to add`,
            content: (
              <Stack gap={16}>
                <Tabs
                  variant="segmented"
                  width="full"
                  label="成员类型"
                  value={kind}
                  tabs={SIGNER_MEMBER_KINDS.map(({ value, label }) => ({ value, label }))}
                  onValueChange={(next) => {
                    setKind(next as SignerMemberKind);
                    setSelected([]);
                  }}
                />
                <Field label={current.label}>
                  <Combobox
                    multiple
                    label={current.label}
                    placeholder={`选择 ${current.label.toLowerCase()}`}
                    emptyText={
                      pool.isPending
                        ? "加载中"
                        : `没有可添加的 ${current.label.toLowerCase()}。它们可能已是成员。`
                    }
                    options={options}
                    value={selected}
                    onValueChange={setSelected}
                  />
                </Field>
                <Field label="角色">
                  <RoleSelect
                    label="角色"
                    options={SIGNER_ROLE_OPTIONS}
                    value={role}
                    onChange={(next) => setRole(next as SignerMemberRole)}
                  />
                </Field>
              </Stack>
            )
          }
        ]}
      />
      <DiscardChangesAlertDialog
        {...discardDialogProps}
        description="您选择的成员和角色将丢失。"
      />
    </>
  );
};
