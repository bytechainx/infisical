import { createNotification } from "@app/components/notifications";
import {
  Alert,
  AlertDescription,
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogConfirmationField,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@app/components/v3";
import { useOrganization, useProject } from "@app/context";
import { getProjectHomePage } from "@app/helpers/project";
import { useAssumeProjectPrivileges } from "@app/hooks/api";
import { ActorType } from "@app/hooks/api/auditLogs/enums";

const CONFIRM_KEY = "assume";

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  actorType: ActorType;
  actorId?: string;
};

export const AssumePrivilegesDialog = ({ isOpen, onOpenChange, actorType, actorId }: Props) => {
  const { currentOrg } = useOrganization();
  const { currentProject } = useProject();
  const assumePrivileges = useAssumeProjectPrivileges();

  const isUser = actorType === ActorType.USER;
  const noun = isUser ? "user" : "machine identity";
  const isActionDisabled = !actorId || !currentOrg?.id || !currentProject?.id;

  const handleConfirm = () => {
    if (!actorId || !currentOrg?.id || !currentProject?.id || assumePrivileges.isPending) return;

    assumePrivileges.mutate(
      {
        actorId,
        actorType,
        projectId: currentProject.id
      },
      {
        onSuccess: () => {
          createNotification({
            type: "success",
            text: `${isUser ? "User" : "Machine identity"} 特权接管已开始`
          });

          const url = getProjectHomePage(currentProject.type, currentProject.environments);
          window.location.assign(
            url.replace("$orgId", currentOrg.id).replace("$projectId", currentProject.id)
          );
        }
      }
    );
  };

  return (
    <AlertDialog
      isPending={assumePrivileges.isPending}
      open={isOpen}
      confirmationValue={CONFIRM_KEY}
      onOpenChange={onOpenChange}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>代入以下对象的特权： {noun}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <Alert variant="warning" appearance="borderless">
              <AlertDescription>
                这将把您的权限设置为以下对象的权限： {noun} 持续 1 小时。
              </AlertDescription>
            </Alert>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogConfirmationField
          inputProps={{ placeholder: `在此输入 ${CONFIRM_KEY}` }}
          onConfirm={handleConfirm}
        />
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="project"
            isDisabled={isActionDisabled}
            onClick={(event) => {
              event.preventDefault();
              handleConfirm();
            }}
          >
            临时提权
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
