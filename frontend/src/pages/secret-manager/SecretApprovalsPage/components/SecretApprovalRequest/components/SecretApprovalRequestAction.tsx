import { useState } from "react";
import {
  CheckIcon,
  CircleXIcon,
  GitMergeIcon,
  GitPullRequestClosedIcon,
  LockIcon,
  LockOpenIcon,
  ShieldAlertIcon,
  TriangleAlertIcon
} from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Checkbox,
  Field,
  FieldLabel,
  Input,
  Label,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useProject, useProjectPermission } from "@app/context";
import {
  usePerformSecretApprovalRequestMerge,
  useUpdateSecretApprovalRequestStatus
} from "@app/hooks/api";
import { EnforcementLevel } from "@app/hooks/api/policies/enums";
import { ProjectMembershipRole } from "@app/hooks/api/roles/types";

type Props = {
  approvalRequestId: string;
  hasMerged?: boolean;
  isMergable?: boolean;
  isAutoApproved?: boolean;
  status: "close" | "open";
  approvals: number;
  canApprove?: boolean;
  isCommitter?: boolean;
  isBypasser: boolean;
  statusChangeByEmail?: string;
  enforcementLevel: EnforcementLevel;
  bypassReason?: string | null;
  environment: string;
  secretPath: string;
};

export const SecretApprovalRequestAction = ({
  approvalRequestId,
  hasMerged,
  status,
  isMergable,
  isAutoApproved,
  approvals,
  statusChangeByEmail,
  enforcementLevel,
  canApprove,
  isCommitter,
  isBypasser,
  bypassReason,
  environment,
  secretPath
}: Props) => {
  const { projectId } = useProject();
  const { hasProjectRole } = useProjectPermission();
  const { mutateAsync: performSecretApprovalMerge, isPending: isMerging } =
    usePerformSecretApprovalRequestMerge();

  const { mutateAsync: updateSecretStatusChange, isPending: isStatusChanging } =
    useUpdateSecretApprovalRequestStatus();

  const [byPassApproval, setByPassApproval] = useState(false);
  const [bypassReasonInput, setBypassReasonInput] = useState("");

  const isValidBypassReason = (value: string) => value.trim().length >= 10;

  const handleSecretApprovalRequestMerge = async () => {
    await performSecretApprovalMerge({
      id: approvalRequestId,
      projectId,
      environment,
      secretPath,
      bypassReason: byPassApproval ? bypassReasonInput : undefined
    });
    createNotification({
      type: "success",
      text: "成功合并请求"
    });
  };

  const handleSecretApprovalStatusChange = async (reqState: "open" | "close") => {
    await updateSecretStatusChange({
      id: approvalRequestId,
      status: reqState,
      projectId
    });
    createNotification({
      type: "success",
      text: "请求更新成功"
    });
  };

  const isSoftEnforcement = enforcementLevel === EnforcementLevel.Soft;
  // Mirrors the backend merge privilege check: project admins, the request author,
  // and policy approvers can all merge once the required approvals are met.
  const canMerge = canApprove || isCommitter || hasProjectRole(ProjectMembershipRole.Admin);

  const isBypassMerge = isSoftEnforcement && !isMergable;

  if (!hasMerged && status === "open") {
    return (
      <div className="flex w-full flex-col gap-3">
        {isSoftEnforcement && !isMergable && isBypasser && (
          <div className="flex flex-col gap-2 border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <Checkbox
                id="byPassApproval"
                isChecked={byPassApproval}
                onCheckedChange={(checked) => setByPassApproval(checked === true)}
                variant="warning"
              />
              <Label htmlFor="byPassApproval" className="text-xs font-normal text-warning">
                不等待审批直接合并（绕过密钥变更策略）
              </Label>
            </div>
            {byPassApproval && (
              <Field>
                <FieldLabel htmlFor="bypassReason" className="flex items-center gap-1">
                  绕过原因
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <TriangleAlertIcon className="size-3.5 text-warning" />
                    </TooltipTrigger>
                    <TooltipContent>
                      输入绕过密钥变更策略的原因
                    </TooltipContent>
                  </Tooltip>
                </FieldLabel>
                <Input
                  id="bypassReason"
                  value={bypassReasonInput}
                  onChange={(e) => setBypassReasonInput(e.target.value)}
                  placeholder="请输入绕过原因（至少 10 个字符）"
                />
              </Field>
            )}
          </div>
        )}
        <div className="flex flex-col gap-3 @2xl:flex-row @2xl:items-center @2xl:justify-between">
          <div className="flex items-center gap-2">
            {isMergable ? (
              <CheckIcon className="size-4 shrink-0 text-success" />
            ) : (
              <CircleXIcon className="size-4 shrink-0 text-danger" />
            )}
            <div className="flex flex-col">
              <span className="text-sm font-medium text-foreground">
                {isMergable ? "可以合并" : "合并已被阻止"}
              </span>
              {isMergable && isAutoApproved && (
                <span className="text-xs text-muted">已自动批准。无需等待。</span>
              )}
              {!isMergable && (
                <span className="text-xs text-muted">
                  至少 {approvals} 批准审核{approvals > 1 ? "s" : ""} 名符合条件的审核人批准。
                  {statusChangeByEmail ? `由 ${statusChangeByEmail} 重新打开。` : ""}
                </span>
              )}
            </div>
          </div>
          {canMerge || isSoftEnforcement ? (
            <div className="flex items-center gap-2">
              <Button
                onClick={() => handleSecretApprovalStatusChange("close")}
                isPending={isStatusChanging}
                variant="danger"
                size="sm"
              >
                <GitPullRequestClosedIcon />
                关闭请求
              </Button>
              <Button
                isDisabled={
                  !(
                    (isMergable && canMerge) ||
                    (isSoftEnforcement && byPassApproval && isValidBypassReason(bypassReasonInput))
                  )
                }
                isPending={isMerging}
                onClick={handleSecretApprovalRequestMerge}
                variant={isBypassMerge ? "warning" : "project"}
                size="sm"
              >
                {isBypassMerge ? <ShieldAlertIcon /> : <GitMergeIcon />}
                合并
              </Button>
            </div>
          ) : (
            <span className="text-sm text-muted">
              仅审批人、请求发起人或项目管理员可以合并
            </span>
          )}
        </div>
      </div>
    );
  }

  if (hasMerged && status === "close") {
    if (bypassReason)
      return (
        <Alert variant="warning">
          <ShieldAlertIcon />
          <AlertTitle>已通过绕过审批合并变更请求</AlertTitle>
          <AlertDescription>
            <span>
              {statusChangeByEmail ? `由 ${statusChangeByEmail} 合并` : "已合并"} 在未获得所需审批的情况下。
            </span>
            <span className="break-words">
              <span className="font-medium text-warning">原因：</span> {bypassReason}
            </span>
          </AlertDescription>
        </Alert>
      );

    return (
      <Alert variant="success">
        <CheckIcon />
        <AlertTitle>变更请求已合并</AlertTitle>
        {statusChangeByEmail && (
          <AlertDescription>合并人 {statusChangeByEmail}.</AlertDescription>
        )}
      </Alert>
    );
  }

  return (
    <Alert variant="warning">
      <LockIcon />
      <div className="col-start-2 flex items-center justify-between gap-3">
        <div>
          <AlertTitle>密钥审批已关闭</AlertTitle>
          {statusChangeByEmail && (
            <AlertDescription>关闭人 {statusChangeByEmail}.</AlertDescription>
          )}
        </div>
        <Button
          onClick={() => handleSecretApprovalStatusChange("open")}
          isPending={isStatusChanging}
          variant="warning"
          size="sm"
          className="shrink-0"
        >
          <LockOpenIcon />
          重新打开请求
        </Button>
      </div>
    </Alert>
  );
};
