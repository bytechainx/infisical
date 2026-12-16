import { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";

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
  FieldLabel
} from "@app/components/v3";
import { useOrganization, useProject } from "@app/context";
import { useGetOrganizationGroups, useListWorkspaceGroups } from "@app/hooks/api";
import { useAddPamProductGroupMember } from "@app/hooks/api/pam";
import { ProjectMembershipRole } from "@app/hooks/api/roles/types";

import { ProductRoleOptionList } from "./ProductRoleOptionList";

type Props = {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
};

export const AddGroupModal = ({ isOpen, onOpenChange }: Props) => {
  const { currentProject } = useProject();
  const { currentOrg } = useOrganization();
  const navigate = useNavigate();
  const { mutate: addGroup, isPending } = useAddPamProductGroupMember();

  const [selectedGroup, setSelectedGroup] = useState<{ id: string; name: string } | null>(null);
  const [selectedRole, setSelectedRole] = useState<string>(ProjectMembershipRole.Member);

  const { data: orgGroups } = useGetOrganizationGroups(currentOrg.id);
  const { data: projectGroups } = useListWorkspaceGroups(currentProject.id, currentProject.type);

  const availableGroups = useMemo(() => {
    const assignedIds = new Set(projectGroups?.map((g) => g.group.id));
    return (orgGroups || []).filter(({ id }) => !assignedIds.has(id));
  }, [orgGroups, projectGroups]);

  const handleClose = () => {
    setSelectedGroup(null);
    setSelectedRole(ProjectMembershipRole.Member);
    onOpenChange(false);
  };

  const handleSubmit = () => {
    if (!selectedGroup) return;

    addGroup(
      {
        projectId: currentProject.id,
        groupId: selectedGroup.id,
        role: selectedRole
      },
      {
        onSuccess: () => {
          createNotification({ text: "已添加用户组", type: "success" });
          handleClose();
        }
      }
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>添加组</DialogTitle>
          <DialogDescription>添加现有组织用户组。</DialogDescription>
        </DialogHeader>

        {availableGroups.length ? (
          <div className="flex flex-col gap-5">
            <Field>
              <FieldLabel htmlFor="pam-add-group">
                组 <span className="text-product-pam">*</span>
              </FieldLabel>
              <Combobox
                id="pam-add-group"
                isClearable={false}
                value={selectedGroup}
                onValueChange={setSelectedGroup}
                getOptionValue={(option) => option.id}
                getOptionLabel={(option) => option.name}
                options={availableGroups}
                placeholder="选择用户组..."
              />
            </Field>

            <Field>
              <FieldLabel>
                产品角色 <span className="text-product-pam">*</span>
              </FieldLabel>
              <ProductRoleOptionList value={selectedRole} onChange={setSelectedRole} />
            </Field>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-muted">
              所有组织用户组均已添加。请先在组织级别创建新的用户组。
            </p>
            <Button
              variant="pam"
              className="self-end"
              onClick={() => {
                handleClose();
                navigate({
                  to: "/organizations/$orgId/access-management" as never,
                  params: { orgId: currentOrg.id } as never,
                  search: { selectedTab: "groups" } as never
                });
              }}
            >
              <ExternalLink />
              前往组织用户组
            </Button>
          </div>
        )}

        {availableGroups.length > 0 && (
          <DialogFooter>
            <Button variant="outline" onClick={handleClose}>
              取消
            </Button>
            <Button
              variant="pam"
              isDisabled={!selectedGroup}
              isPending={isPending}
              onClick={handleSubmit}
            >
              添加组
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
};
