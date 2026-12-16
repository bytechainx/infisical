import { useState } from "react";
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
import { Icon } from "@infisical/cipher/ui/icon";
import { Stack } from "@infisical/cipher/ui/layout";
import { ArrowRightIcon } from "lucide-react";

import { AgentVaultMemberType } from "@app/hooks/api/agentVault/enums";
import { OrgAccessControlTabSections } from "@app/types/org";

import { useV4Adapter } from "../../../data/adapters";
import { accessLinks } from "../../links";
import { useGo } from "../../navigation";
import { useDebounced } from "../../org/use-debounced";
import { useProjectScope } from "../../project/scope";
import { failed, saved, toast } from "../../toast";
import { Muted } from "../../ui";
import { DEFAULT_PRODUCT_ROLE, ProductRoleField } from "./shared";

const Content = ({ projectId, onClose }: { projectId: string; onClose: () => void }) => {
  const { orgId } = useProjectScope();
  const go = useGo();
  const av = useV4Adapter("agentVault");
  const addMembers = av.useAddMembers(projectId);
  const [group, setGroup] = useState("");
  const [role, setRole] = useState<string>(DEFAULT_PRODUCT_ROLE);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search.trim());
  const [pending, setPending] = useState(false);

  const available = av.useAvailableMembers(projectId, {
    actorType: AgentVaultMemberType.Group,
    search: debouncedSearch || undefined
  });
  const current = av.useMembers(projectId, { actorType: AgentVaultMemberType.Group, limit: 1 });

  const actors = available.data?.actors ?? [];
  const options = actors.map((actor) => ({ value: actor.id, label: actor.name }));
  const nothingToAdd = Boolean(available.data) && !available.data?.totalCount && !debouncedSearch;
  const orgHasNoGroups = nothingToAdd && !current.data?.totalCount;
  const truncated = (available.data?.totalCount ?? 0) > options.length;

  const submit = async () => {
    const selected = options.find((option) => option.value === group);
    if (!selected) return;
    setPending(true);
    try {
      const { skipped } = await addMembers.mutateAsync({ groupIds: [group], role });
      if (skipped.length) toast({ title: `${selected.label} 已拥有此项目的访问权限` });
      else saved(`${selected.label} added`);
      onClose();
    } catch (error) {
      failed("Failed to add group", error);
    } finally {
      setPending(false);
    }
  };

  const cancel = (
    <Button variant="ghost" onClick={onClose}>
      取消
    </Button>
  );

  return (
    <DialogContent pending={pending}>
      <DialogHeader>
        <DialogTitle>添加组</DialogTitle>
        <DialogDescription>
          该用户组中的所有成员都将获得访问权限，包括之后加入该用户组的成员。
        </DialogDescription>
      </DialogHeader>
      {nothingToAdd ? (
        <>
          <Muted>
            {orgHasNoGroups
              ? "您的组织尚未创建任何用户组。请在组织级别创建一个用户组，然后再将其添加到此项目。"
              : "组织中的所有用户组均已添加。如需添加其他用户组，请先在组织级别创建一个。"}
          </Muted>
          <DialogFooter>
            {cancel}
            <Button
              variant="outline"
              onClick={() => {
                onClose();
                go(accessLinks.org(orgId, OrgAccessControlTabSections.Groups));
              }}
            >
              前往组织用户组
              <Icon icon={ArrowRightIcon} />
            </Button>
          </DialogFooter>
        </>
      ) : (
        <>
          <form
            id="add-agent-vault-group"
            onSubmit={(event) => {
              event.preventDefault();
              submit();
            }}
          >
            <Stack gap={16}>
              <Field
                label="组"
                description={
                  truncated ? "按名称搜索未列出的用户组。" : undefined
                }
              >
                <Combobox
                  label="组"
                  placeholder="选择用户组..."
                  noMatchText="No groups match your search"
                  options={options}
                  value={group}
                  loading={
                    available.isPending || available.isFetching || search.trim() !== debouncedSearch
                  }
                  onSearch={setSearch}
                  onChange={setGroup}
                />
              </Field>
              <ProductRoleField value={role} onChange={setRole} idPrefix="add-group-role" />
            </Stack>
          </form>
          <DialogFooter>
            {cancel}
            <Button
              variant="accent"
              type="submit"
              form="add-agent-vault-group"
              loading={pending}
              disabledReason={group ? undefined : "Select a group first"}
            >
              添加组
            </Button>
          </DialogFooter>
        </>
      )}
    </DialogContent>
  );
};

export const AddGroupDialog = ({
  projectId,
  open,
  onOpenChange
}: {
  projectId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => (
  <Dialog open={open} onOpenChange={onOpenChange}>
    <Content key={String(open)} projectId={projectId} onClose={() => onOpenChange(false)} />
  </Dialog>
);
