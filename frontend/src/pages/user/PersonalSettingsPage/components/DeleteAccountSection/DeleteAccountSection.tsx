import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Trash2Icon } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  ConfirmationAlertDialog
} from "@app/components/v3";
import { useDeleteMe, useGetMyDeletionEligibility } from "@app/hooks/api";
import { TUserDeletionEligibility } from "@app/hooks/api/users/types";

const DELETE_CONFIRMATION = "delete my account";

const OrgList = ({ orgs }: { orgs: { id: string; name: string }[] }) => (
  <ul className="list-disc pl-5">
    {orgs.map((org) => (
      <li key={org.id} className="font-medium text-foreground">
        {org.name}
      </li>
    ))}
  </ul>
);

const BlockedReasons = ({ eligibility }: { eligibility: TUserDeletionEligibility }) => (
  <div className="flex flex-col gap-2">
    {eligibility.isOnlyServerAdmin && (
      <p>
        您是此实例上的唯一服务器管理员。请先将另一名用户提升为服务器管理员。
      </p>
    )}
    {eligibility.lastAdminOrganizations.length > 0 && (
      <>
        <p>
          您是这些组织的唯一管理员。请先在每个组织中将另一名成员提升为管理员，以确保组织保留可管理人员。
        </p>
        <OrgList orgs={eligibility.lastAdminOrganizations} />
      </>
    )}
  </div>
);

export const DeleteAccountSection = () => {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);

  const { mutateAsync: deleteUserMutateAsync, isPending } = useDeleteMe();
  const {
    data: eligibility,
    isFetching: isLoadingEligibility,
    refetch: refetchEligibility
  } = useGetMyDeletionEligibility({ enabled: false });

  const lastMemberOrgs = eligibility?.lastMemberOrganizations ?? [];
  const deletesOrgs = lastMemberOrgs.length > 0;
  const isBlocked = eligibility ? !eligibility.canDelete : false;

  const handleOpen = async () => {
    const { isSuccess } = await refetchEligibility();
    if (isSuccess) {
      setIsOpen(true);
      return;
    }
    createNotification({
      text: "无法检查您的账户是否可删除。请重试。",
      type: "error"
    });
  };

  const handleDeleteAccountSubmit = async () => {
    try {
      await deleteUserMutateAsync({
        lastMemberOrganizationIds: lastMemberOrgs.map((org) => org.id)
      });

      createNotification({
        text: "账户已删除。",
        type: "success"
      });

      setIsOpen(false);
      navigate({ to: "/login" });
    } catch {
      // Global toast already shows the error. Refetch in case the server said no because things changed.
      await refetchEligibility();
    }
  };

  return (
    <>
      <Card className="gap-0 overflow-hidden border-danger/25 p-0">
        <CardHeader className="p-6">
          <CardTitle className="font-alliance">删除账户</CardTitle>
          <CardDescription>
            永久删除您的账户并吊销其对 Infisical 的访问权限。您作为最后一名成员所在的组织也将随之删除。此操作不可撤销。
          </CardDescription>
        </CardHeader>
        <CardFooter className="min-h-8 justify-end border-t border-danger/15 bg-danger/5 p-4">
          <Button variant="danger" size="sm" isPending={isLoadingEligibility} onClick={handleOpen}>
            <Trash2Icon />
            删除账户
          </Button>
        </CardFooter>
      </Card>

      <AlertDialog open={isOpen && isBlocked} onOpenChange={setIsOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>您暂时无法删除账户</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="w-full">
                {eligibility && <BlockedReasons eligibility={eligibility} />}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>关闭</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ConfirmationAlertDialog
        key={lastMemberOrgs
          .map((org) => org.id)
          .sort()
          .join(",")}
        isOpen={isOpen && !isBlocked}
        onOpenChange={setIsOpen}
        title="删除您的账户？"
        description={
          deletesOrgs ? (
            <div className="flex flex-col gap-2">
              <p>
                您是这些组织的最后一名成员，因此删除账户也会永久删除这些组织及其所有数据。其名下所有订阅将立即取消，任何剩余预付额度均将作废且不予退款。
              </p>
              <OrgList orgs={lastMemberOrgs} />
              <p>此操作不可撤销。</p>
            </div>
          ) : (
            "您的账户将永久失去对 Infisical 的访问权限。此操作无法撤销。"
          )
        }
        confirmKey={DELETE_CONFIRMATION}
        confirmLabel={deletesOrgs ? "Delete Account and Organizations" : "Delete Account"}
        isPending={isPending || isLoadingEligibility}
        onConfirm={handleDeleteAccountSubmit}
      />
    </>
  );
};
