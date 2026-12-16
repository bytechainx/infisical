import { createNotification } from "@app/components/notifications";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmationAlertDialog
} from "@app/components/v3";
import { useProject } from "@app/context";
import { useDeletePkiAlert } from "@app/hooks/api";
import { usePopUp } from "@app/hooks/usePopUp";

import { PkiAlertModal } from "./PkiAlertModal";
import { PkiAlertsTable } from "./PkiAlertsTable";

export const PkiAlertsSection = () => {
  const { currentProject } = useProject();
  const projectId = currentProject?.id || "";
  const { mutateAsync: deletePkiAlert } = useDeletePkiAlert();

  const { popUp, handlePopUpOpen, handlePopUpClose, handlePopUpToggle } = usePopUp([
    "pkiAlert",
    "deletePkiAlert"
  ] as const);

  const onRemoveAlertSubmit = async (alertId: string) => {
    if (!projectId) return;

    await deletePkiAlert({
      alertId
    });

    createNotification({
      text: "成功删除告警",
      type: "success"
    });

    handlePopUpClose("deletePkiAlert");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          告警 <Badge variant="neutral">旧版</Badge>
        </CardTitle>
        <CardDescription>在应用内创建新告警。</CardDescription>
      </CardHeader>
      <CardContent>
        <PkiAlertsTable handlePopUpOpen={handlePopUpOpen} />
      </CardContent>
      <PkiAlertModal popUp={popUp} handlePopUpToggle={handlePopUpToggle} />
      <ConfirmationAlertDialog
        isOpen={popUp.deletePkiAlert.isOpen}
        description="此操作不可逆。"
        title={`确定要移除告警 ${(popUp?.deletePkiAlert?.data as { name: string })?.name || ""} 吗？`}
        onOpenChange={(isOpen) => handlePopUpToggle("deletePkiAlert", isOpen)}
        confirmKey="confirm"
        onConfirm={() =>
          onRemoveAlertSubmit((popUp?.deletePkiAlert?.data as { alertId: string })?.alertId)
        }
      />
    </Card>
  );
};
