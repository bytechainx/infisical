import { useEffect, useMemo, useState } from "react";
import { Alert } from "@infisical/cipher/ui/alert";
import { Button } from "@infisical/cipher/ui/button";
import { Combobox } from "@infisical/cipher/ui/combobox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { Field } from "@infisical/cipher/ui/field";
import { Stack } from "@infisical/cipher/ui/layout";
import { useNavigate, useSearch } from "@tanstack/react-router";

import { AgentVaultMemberType } from "@app/hooks/api/agentVault/enums";

import { useV4Adapter } from "../../../data/adapters";
import { useDebounced } from "../../org/use-debounced";
import { failed, saved, toast } from "../../toast";
import { DEFAULT_PRODUCT_ROLE, memberDisplayName, ProductRoleField } from "./shared";

const REQUESTER_LIMIT = 20;

export const InviteMembersDialog = ({
  projectId,
  open,
  onOpenChange
}: {
  projectId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const av = useV4Adapter("agentVault");
  const addMembers = av.useAddMembers(projectId);
  const navigate = useNavigate();
  const requesterEmail = useSearch({
    strict: false,
    select: (search) => (search as { requesterEmail?: string }).requesterEmail
  });
  const [selected, setSelected] = useState<string[]>([]);
  const [role, setRole] = useState<string>(DEFAULT_PRODUCT_ROLE);
  const [pending, setPending] = useState(false);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search.trim());

  const { data: requesterMatch } = av.useMembers(
    projectId,
    { actorType: AgentVaultMemberType.User, search: requesterEmail, limit: REQUESTER_LIMIT },
    Boolean(requesterEmail)
  );
  const {
    data: available,
    isPending: loadingCandidates,
    isFetching: fetchingCandidates
  } = av.useAvailableMembers(
    projectId,
    { actorType: AgentVaultMemberType.User, search: debouncedSearch || undefined },
    open
  );
  const { data: requesterCandidates } = av.useAvailableMembers(
    projectId,
    { actorType: AgentVaultMemberType.User, search: requesterEmail, limit: REQUESTER_LIMIT },
    Boolean(requesterEmail)
  );

  const requester = requesterEmail
    ? requesterCandidates?.actors.find(
        (actor) => actor.username === requesterEmail || actor.email === requesterEmail
      )
    : undefined;
  const requesterLabel = requester ? memberDisplayName(requester) : "";
  const requesterUserId = requester?.id;
  const isRequesterMember = Boolean(
    requesterEmail && requesterMatch?.members.some((member) => member.username === requesterEmail)
  );

  const options = useMemo(() => {
    const actors = [...(available?.actors ?? [])];
    if (requester && !actors.some((actor) => actor.id === requester.id)) actors.push(requester);
    return actors.map((actor) => ({
      value: actor.id,
      label: memberDisplayName(actor),
      meta: actor.email || actor.username
    }));
  }, [available, requester]);

  useEffect(() => {
    if (!requesterEmail) return;
    if (isRequesterMember) {
      setSelected([]);
      return;
    }
    if (requesterUserId) setSelected([requesterUserId]);
  }, [requesterEmail, requesterUserId, isRequesterMember]);

  const close = () => {
    setSelected([]);
    setRole(DEFAULT_PRODUCT_ROLE);
    setSearch("");
    if (requesterEmail)
      navigate({
        to: ".",
        search: (prev: object) => ({ ...prev, requesterEmail: "" }),
        replace: true
      });
    onOpenChange(false);
  };

  const submit = async () => {
    setPending(true);
    try {
      const { members, skipped } = await addMembers.mutateAsync({ userIds: selected, role });
      if (members.length) {
        saved(
          `${members.length} user${members.length === 1 ? "" : "s"} added${skipped.length ? `. ${skipped.length} already had access.` : ""}`
        );
      } else {
        toast({
          title:
            skipped.length === 1
              ? "该用户已拥有此项目的访问权限"
              : `所有 ${skipped.length} 均已拥有此项目的访问权限`
        });
      }
      close();
    } catch (error) {
      failed("Failed to add users", error);
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent pending={pending}>
        <DialogHeader>
          <DialogTitle>添加用户</DialogTitle>
          <DialogDescription>添加您所在组织的现有成员。</DialogDescription>
        </DialogHeader>
        <form
          id="add-agent-vault-users"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <Stack gap={16}>
            <Field label="用户">
              <Combobox
                multiple
                label="用户"
                placeholder="选择用户..."
                noMatchText="No one matches who is not already a member"
                options={options}
                value={selected}
                loading={
                  loadingCandidates || fetchingCandidates || search.trim() !== debouncedSearch
                }
                onSearch={setSearch}
                onChange={setSelected}
              />
            </Field>
            <ProductRoleField value={role} onChange={setRole} idPrefix="invite-role" />
            {requesterEmail && isRequesterMember && (
              <Alert tone="bad">所请求的用户已拥有此项目的访问权限。</Alert>
            )}
            {requesterEmail && !isRequesterMember && requesterUserId && (
              <Alert>{`分配角色以向请求用户 ${requesterLabel} 授予访问权限。`}</Alert>
            )}
            {requesterEmail && !isRequesterMember && !requesterUserId && (
              <Alert>{`组织中没有与 ${requesterEmail} 匹配的成员。`}</Alert>
            )}
          </Stack>
        </form>
        <DialogFooter>
          <Button variant="ghost" onClick={close}>
            取消
          </Button>
          <Button
            variant="accent"
            type="submit"
            form="add-agent-vault-users"
            loading={pending}
            disabledReason={selected.length ? undefined : "Select at least one user first"}
          >
            添加用户
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
