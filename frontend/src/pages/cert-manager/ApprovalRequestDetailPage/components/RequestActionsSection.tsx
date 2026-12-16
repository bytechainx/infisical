import { useState } from "react";
import { CheckIcon, TriangleAlertIcon, XIcon } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  Button,
  Card,
  CardContent,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldContent,
  FieldLabel,
  TextArea
} from "@app/components/v3";
import { useUser } from "@app/context";
import { usePopUp } from "@app/hooks";
import { ApprovalPolicyType } from "@app/hooks/api/approvalPolicies";
import {
  ApprovalRequestStepStatus,
  TApprovalRequest,
  useApproveApprovalRequest,
  useRejectApprovalRequest
} from "@app/hooks/api/approvalRequests";

import { getDecisionText } from "./decisionText";

type Props = {
  request: TApprovalRequest;
  canReview: boolean;
};

export const RequestActionsSection = ({ request, canReview }: Props) => {
  const { user } = useUser();
  const [comment, setComment] = useState("");
  const { handlePopUpOpen, handlePopUpToggle, popUp } = usePopUp(["approveModal", "rejectModal"]);

  const userId = user?.id || "";

  const { mutateAsync: approveRequest, isPending: isApproving } = useApproveApprovalRequest();
  const { mutateAsync: rejectRequest, isPending: isRejecting } = useRejectApprovalRequest();

  // canReview comes from the same check the approve and reject calls run, on the step in progress.
  if (!canReview) {
    return null;
  }

  const currentStep = request.steps.find(
    (step) => step.status === ApprovalRequestStepStatus.InProgress
  );

  if (!currentStep) {
    return null;
  }

  if (request.type === ApprovalPolicyType.CertCodeSigning && request.requesterId === userId) {
    return null;
  }

  const decisionText = getDecisionText(request);

  const hasAlreadyActed = currentStep.approvals.some(
    (approval) => approval.approverUserId === userId
  );

  if (hasAlreadyActed) {
    return (
      <Card>
        <CardContent>
          <p className="text-sm text-muted">
            您已批准此请求。
          </p>
        </CardContent>
      </Card>
    );
  }

  const handleApprove = async () => {
    try {
      await approveRequest({
        policyType: request.type,
        requestId: request.id,
        comment: comment || undefined
      });
      createNotification({
        text: "请求已批准",
        type: "success"
      });
      handlePopUpToggle("approveModal", false);
    } finally {
      setComment("");
    }
  };

  const handleReject = async () => {
    try {
      await rejectRequest({
        policyType: request.type,
        requestId: request.id,
        comment: comment || undefined
      });
      createNotification({
        text: "请求已拒绝",
        type: "success"
      });
      handlePopUpToggle("rejectModal", false);
    } finally {
      setComment("");
    }
  };

  return (
    <>
      <Card>
        <CardContent className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <TriangleAlertIcon className="size-4 text-warning" />
            <h3 className="font-normal text-foreground">需要操作</h3>
          </div>
          <p className="text-sm text-muted">
            您是此请求的审批人。请在做出决定前仔细审查详细信息。
          </p>
          <div className="flex flex-col gap-2">
            <Button
              variant="project"
              onClick={() => handlePopUpOpen("approveModal")}
              isDisabled={isRejecting}
              className="w-full"
            >
              <CheckIcon className="mr-1.5 size-4" />
              批准请求
            </Button>
            <Button
              variant="danger"
              onClick={() => handlePopUpOpen("rejectModal")}
              isDisabled={isApproving}
              className="w-full"
            >
              <XIcon className="mr-1.5 size-4" />
              拒绝请求
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={popUp.approveModal.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("approveModal", isOpen)}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>批准请求</DialogTitle>
            <DialogDescription>{decisionText.approve}</DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel>备注（可选）</FieldLabel>
            <FieldContent>
              <TextArea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="添加关于您审批的备注..."
                rows={3}
                className="resize-y"
              />
            </FieldContent>
          </Field>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => handlePopUpToggle("approveModal", false)}
              className="flex-1"
            >
              取消
            </Button>
            <Button
              variant="project"
              onClick={handleApprove}
              isPending={isApproving}
              className="flex-1"
            >
              确认批准
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={popUp.rejectModal.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("rejectModal", isOpen)}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>拒绝请求</DialogTitle>
            <DialogDescription>{decisionText.reject}</DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel>拒绝原因（可选）</FieldLabel>
            <FieldContent>
              <TextArea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="说明拒绝此请求的原因..."
                rows={3}
                className="resize-y"
              />
            </FieldContent>
          </Field>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => handlePopUpToggle("rejectModal", false)}
              className="flex-1"
            >
              取消
            </Button>
            <Button
              variant="danger"
              onClick={handleReject}
              isPending={isRejecting}
              className="flex-1"
            >
              确认拒绝
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};
