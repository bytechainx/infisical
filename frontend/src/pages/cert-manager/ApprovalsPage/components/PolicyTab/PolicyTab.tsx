import { createNotification } from "@app/components/notifications";
import { AccessRestrictedDialog, ConfirmationAlertDialog } from "@app/components/v3";
import { useProject, useProjectPermission } from "@app/context";
import { usePopUp } from "@app/hooks";
import { ApprovalPolicyType, useDeleteApprovalPolicy } from "@app/hooks/api/approvalPolicies";
import { ProjectMembershipRole } from "@app/hooks/api/roles/types";

import { PoliciesTable } from "./components/PoliciesTable";
import { PolicyModal } from "./components/PolicyModal";

export const PolicyTab = () => {
  const { currentProject } = useProject();
  const { memberships } = useProjectPermission();

  const isAdmin = memberships.some((m) =>
    m.roles.some((r) => r.role === ProjectMembershipRole.Admin)
  );

  const { mutateAsync: deleteApprovalPolicy } = useDeleteApprovalPolicy();

  const { handlePopUpToggle, popUp, handlePopUpOpen, handlePopUpClose } = usePopUp([
    "policy",
    "deletePolicy"
  ] as const);

  if (!isAdmin) {
    return (
      <AccessRestrictedDialog
        missing={[{ action: "Admin role", subject: "Certificate Management", labelled: true }]}
      />
    );
  }

  const handleDeletePolicy = async () => {
    const policyId = (popUp?.deletePolicy?.data as { policyId: string })?.policyId;
    if (!currentProject?.id) return;
    if (!policyId) return;

    await deleteApprovalPolicy({
      policyType: ApprovalPolicyType.CertRequest,
      policyId
    });
    createNotification({
      text: "成功删除策略",
      type: "success"
    });
    handlePopUpClose("deletePolicy");
  };

  return (
    <div className="mb-6 rounded-lg border border-border-control bg-surface-base p-4">
      <div className="mb-4 flex items-start">
        <div className="flex-1">
          <div className="flex items-center gap-x-2">
            <p className="text-xl font-medium text-foreground">证书审批策略</p>
          </div>
          <p className="text-sm text-label-secondary">
            在应用外部创建的现有策略仍可编辑。请在应用内部创建新的审批策略。
          </p>
        </div>
      </div>

      <PoliciesTable handlePopUpOpen={handlePopUpOpen} />
      <PolicyModal popUp={popUp} handlePopUpToggle={handlePopUpToggle} />
      <ConfirmationAlertDialog
        isOpen={popUp.deletePolicy.isOpen}
        description="此操作不可逆。"
        confirmKey="delete"
        title="确定要删除此策略吗？"
        onOpenChange={(isOpen) => handlePopUpToggle("deletePolicy", isOpen)}
        onConfirm={handleDeletePolicy}
      />
    </div>
  );
};
