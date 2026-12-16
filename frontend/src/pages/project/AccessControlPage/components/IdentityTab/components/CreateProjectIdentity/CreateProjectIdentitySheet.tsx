import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@app/components/v3";
import {
  ProjectPermissionIdentityActions,
  ProjectPermissionSub,
  useProject,
  useProjectPermission
} from "@app/context";
import { ProjectType } from "@app/hooks/api/projects/types";

import { CreateProjectIdentityForm } from "./CreateProjectIdentityForm";

const PRODUCT_LABELS: Partial<Record<ProjectType, string>> = {
  [ProjectType.CertificateManager]: "Certificate Manager",
  [ProjectType.SecretScanning]: "Secret Scanning",
  [ProjectType.PAM]: "PAM"
};

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

export const CreateProjectIdentitySheet = ({ isOpen, onOpenChange }: Props) => {
  const { currentProject } = useProject();
  const { permission } = useProjectPermission();

  // Additional privileges are a Secret Manager concept; the other products grant access per-resource.
  const canGrantPrivileges =
    currentProject.type === ProjectType.SecretManager &&
    currentProject.isLegacyAdditionalPrivilegesEnabled &&
    permission.can(ProjectPermissionIdentityActions.Edit, ProjectPermissionSub.Identity) &&
    permission.can(
      ProjectPermissionIdentityActions.AssignAdditionalPrivileges,
      ProjectPermissionSub.Identity
    );

  const productLabel = PRODUCT_LABELS[currentProject.type] ?? "Project";

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex flex-col gap-0 sm:max-w-lg">
        <SheetHeader className="border-b">
          <SheetTitle>{`将机器身份添加到 ${productLabel}`}</SheetTitle>
          <SheetDescription>
            创建新的机器身份或分配现有机器身份
          </SheetDescription>
        </SheetHeader>
        {isOpen && (
          <CreateProjectIdentityForm
            projectId={currentProject.id}
            projectType={currentProject.type}
            productLabel={productLabel}
            canGrantPrivileges={canGrantPrivileges}
            onClose={() => onOpenChange(false)}
          />
        )}
      </SheetContent>
    </Sheet>
  );
};
