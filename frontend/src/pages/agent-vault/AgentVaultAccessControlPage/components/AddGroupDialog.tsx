import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRightIcon } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  Button,
  Combobox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel
} from "@app/components/v3";
import { useOrganization, useProject } from "@app/context";
import { useDebounce } from "@app/hooks";
import {
  useAddAgentVaultMembers,
  useListAgentVaultMembers,
  useListAvailableAgentVaultMembers
} from "@app/hooks/api/agentVault";
import { AgentVaultMemberType } from "@app/hooks/api/agentVault/enums";
import { ProjectMembershipRole } from "@app/hooks/api/roles/types";

import { ProductRoleField } from "./ProductRoleField";

type TOption = { value: string; label: string };

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

export const AddGroupDialog = ({ isOpen, onOpenChange }: Props) => {
  const { projectId } = useProject();
  const { currentOrg } = useOrganization();
  const addMembers = useAddAgentVaultMembers(projectId);

  const [group, setGroup] = useState<TOption | null>(null);
  const [role, setRole] = useState<string>(ProjectMembershipRole.Member);
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search);

  const { data, isFetching } = useListAvailableAgentVaultMembers(
    projectId,
    { actorType: AgentVaultMemberType.Group, search: debouncedSearch.trim() || undefined },
    isOpen
  );
  // Only for the empty state: with nothing available, this is what tells an organization that has no
  // groups at all apart from one whose groups are all already members.
  const { data: memberData } = useListAgentVaultMembers(
    projectId,
    { actorType: AgentVaultMemberType.Group, limit: 1 },
    isOpen
  );

  const options = useMemo<TOption[]>(
    () => (data?.actors ?? []).map((actor) => ({ value: actor.id, label: actor.name })),
    [data]
  );

  const availableCount = data?.totalCount ?? 0;
  const isListTruncated = availableCount > options.length;
  // A search that matches nothing is not an empty organization, so it keeps the picker and answers
  // inside the dropdown instead.
  const hasNothingToAdd = Boolean(data) && availableCount === 0 && !debouncedSearch.trim();
  const orgHasNoGroups = hasNothingToAdd && (memberData?.totalCount ?? 0) === 0;

  const handleClose = () => {
    setGroup(null);
    setRole(ProjectMembershipRole.Member);
    setSearch("");
    onOpenChange(false);
  };

  const handleAdd = async () => {
    try {
      if (!group) return;
      const { skipped } = await addMembers.mutateAsync({ groupIds: [group.value], role });
      createNotification({
        text: skipped.length
          ? `“${group.label}”已拥有此项目的访问权限`
          : `已添加“${group.label}”`,
        type: skipped.length ? "info" : "success"
      });
      handleClose();
    } catch {
      // A failed request returns a 4xx that the global request handler surfaces as a toast
    }
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) {
          handleClose();
          return;
        }
        onOpenChange(open);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>添加组</DialogTitle>
          <DialogDescription>
            该用户组中的所有成员都将获得访问权限，包括之后加入该用户组的成员。
          </DialogDescription>
        </DialogHeader>

        {hasNothingToAdd ? (
          <div className="flex flex-col gap-4">
            <p className="text-sm">
              {orgHasNoGroups
                ? "您的组织尚未创建任何用户组。请在组织级别创建一个用户组，然后再将其添加到此项目。"
                : "组织中的所有用户组均已添加。如需添加其他用户组，请先在组织级别创建一个。"}
            </p>
            <DialogFooter>
              <Button variant="outline" onClick={handleClose}>
                取消
              </Button>
              <Button asChild variant="av">
                <Link
                  to={"/organizations/$orgId/access-management" as const}
                  params={{ orgId: currentOrg.id }}
                  search={{ selectedTab: "groups" }}
                >
                  前往组织用户组 <ArrowRightIcon />
                </Link>
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <>
            <Field>
              <FieldLabel htmlFor="agent-vault-add-group">组</FieldLabel>
              <FieldContent>
                <Combobox
                  id="agent-vault-add-group"
                  options={options}
                  value={group}
                  isLoading={isFetching}
                  onSearchChange={setSearch}
                  getOptionValue={(option) => option.value}
                  getOptionLabel={(option) => option.label}
                  placeholder="选择用户组"
                  searchPlaceholder="搜索组..."
                  searchAriaLabel="Search groups"
                  emptyMessage="没有与您的搜索匹配的用户组"
                  modal
                  onValueChange={(next) => setGroup(next ?? null)}
                />
                {isListTruncated && (
                  <FieldDescription>
                    按名称搜索未列出的用户组。
                  </FieldDescription>
                )}
              </FieldContent>
            </Field>

            <Field>
              <FieldLabel>产品角色</FieldLabel>
              <FieldContent>
                <ProductRoleField value={role} onChange={setRole} idPrefix="add-group-role" />
              </FieldContent>
            </Field>

            <DialogFooter>
              <Button variant="outline" onClick={handleClose}>
                取消
              </Button>
              <Button
                variant="av"
                isPending={addMembers.isPending}
                isDisabled={!group}
                onClick={handleAdd}
              >
                添加组
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};
