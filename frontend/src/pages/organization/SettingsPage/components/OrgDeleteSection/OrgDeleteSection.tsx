import { useNavigate } from "@tanstack/react-router";
import { Trash2Icon } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  Button,
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  ConfirmationAlertDialog
} from "@app/components/v3";
import { useOrganization, useOrgPermission } from "@app/context";
import { isInfisicalCloud } from "@app/helpers/platform";
import { OrgMembershipRole } from "@app/helpers/roles";
import { useDeleteOrgById, useGetBillingOverview } from "@app/hooks/api";
import { clearSession } from "@app/hooks/api/users/queries";
import { usePopUp } from "@app/hooks/usePopUp";

const CONFIRM_KEYWORD = "confirm";

export const OrgDeleteSection = () => {
  const navigate = useNavigate();
  const { currentOrg, isSubOrganization } = useOrganization();
  const { hasOrgRole } = useOrgPermission();

  const { popUp, handlePopUpOpen, handlePopUpToggle } = usePopUp(["deleteOrg"] as const);

  const { mutateAsync, isPending } = useDeleteOrgById();

  const isAdmin = hasOrgRole(OrgMembershipRole.Admin);
  // Only cloud root orgs have their own subscription.
  const overview = useGetBillingOverview(currentOrg?.id ?? "", {
    enabled: isAdmin && !isSubOrganization
  });
  const cancelsSubscription =
    !isSubOrganization && (overview.data ? overview.data.isCloud : isInfisicalCloud());

  const handleDeleteOrgSubmit = async () => {
    if (!currentOrg?.id) return;

    await mutateAsync({
      organizationId: currentOrg?.id
    });

    createNotification({
      text: "成功删除组织",
      type: "success"
    });

    clearSession();
    navigate({ to: "/login" });
  };

  return (
    <Card className="gap-0 overflow-hidden border-danger/25 p-0">
      <CardHeader className="p-6">
        <CardTitle>危险操作区</CardTitle>
        <CardDescription>
          永久删除此组织及其所有数据
          {cancelsSubscription && "，并取消其订阅"}。此操作无法撤销。
        </CardDescription>
      </CardHeader>
      <CardFooter className="min-h-8 justify-end border-t border-danger/15 bg-danger/5 p-4">
        <Button
          size="sm"
          variant="danger"
          isPending={isPending}
          isDisabled={!isAdmin}
          onClick={() => handlePopUpOpen("deleteOrg")}
        >
          <Trash2Icon />
          删除组织
        </Button>
      </CardFooter>
      <ConfirmationAlertDialog
        isOpen={popUp.deleteOrg.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("deleteOrg", isOpen)}
        title={`删除“${currentOrg?.name}”`}
        description={`此操作将永久删除该组织及其所有数据。${cancelsSubscription
            ? " Its subscription is canceled immediately, and any remaining prepaid commitment is forfeited without a refund."
            : ""} 此操作无法撤销。`}
        confirmKey={CONFIRM_KEYWORD}
        confirmLabel="Delete Organization"
        isPending={isPending}
        onConfirm={handleDeleteOrgSubmit}
      />
    </Card>
  );
};
