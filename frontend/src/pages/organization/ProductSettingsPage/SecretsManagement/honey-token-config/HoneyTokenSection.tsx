import { ShieldAlert } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import { OrgPermissionCan } from "@app/components/permissions";
import {
  Badge,
  Button,
  Card,
  CardAction,
  CardDescription,
  CardHeader,
  CardTitle
} from "@app/components/v3";
import { OrgPermissionHoneyTokenActions, OrgPermissionSubjects } from "@app/context";
import { usePopUp } from "@app/hooks";
import {
  HoneyTokenConfigStatus,
  HoneyTokenType,
  useGetHoneyTokenConfig,
  useTestHoneyTokenConnection
} from "@app/hooks/api/honeyToken";

import { HoneyTokenModal } from "./HoneyTokenModal";

export const HoneyTokenSection = () => {
  const { popUp, handlePopUpOpen, handlePopUpToggle } = usePopUp(["honeyTokenModal"] as const);

  const { data: existingConfig } = useGetHoneyTokenConfig(HoneyTokenType.AWS, {
    retry: false
  });
  const { mutateAsync: testConnection, isPending: isTesting } = useTestHoneyTokenConnection();

  const hasConfig = Boolean(existingConfig);
  const isConfigVerified = existingConfig?.status === HoneyTokenConfigStatus.Complete;

  const handleTestConnection = async () => {
    try {
      const result = await testConnection(HoneyTokenType.AWS);
      if (result.isConnected) {
        createNotification({
          text: `CloudFormation 堆栈“${result.stackName}”已部署且状态正常。`,
          type: "success"
        });
      } else {
        createNotification({
          text: result.status
            ? `堆栈“${result.stackName}”尚未就绪（状态：${result.status}）。`
            : `未找到堆栈“${result.stackName}”。请先部署该堆栈。`,
          type: "error"
        });
      }
    } catch {
      createNotification({
        text: "测试连接失败。请检查您的 AWS 应用连接权限。",
        type: "error"
      });
    }
  };

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>
            <ShieldAlert className="size-4 text-accent" />
            AWS 蜜罐令牌
            {hasConfig && (
              <Badge variant={isConfigVerified ? "success" : "warning"}>
                {isConfigVerified ? "已验证" : "等待验证"}
              </Badge>
            )}
          </CardTitle>
          <CardDescription>
            在您的 AWS 账户中植入诱饵 IAM 凭据。每次发生访问尝试时，Infisical 都会发出告警。
          </CardDescription>
          <CardAction>
            <OrgPermissionCan
              I={OrgPermissionHoneyTokenActions.Setup}
              a={OrgPermissionSubjects.HoneyTokens}
            >
              {(isAllowed) => (
                <div className="flex gap-2">
                  {hasConfig && (
                    <Button
                      variant="outline"
                      isDisabled={!isAllowed || isTesting}
                      isPending={isTesting}
                      onClick={handleTestConnection}
                    >
                      验证连接
                    </Button>
                  )}
                  <Button
                    variant="project"
                    isDisabled={!isAllowed}
                    onClick={() => handlePopUpOpen("honeyTokenModal")}
                  >
                    {hasConfig ? "管理" : "连接"}
                  </Button>
                </div>
              )}
            </OrgPermissionCan>
          </CardAction>
        </CardHeader>
      </Card>
      <HoneyTokenModal
        isOpen={popUp.honeyTokenModal.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("honeyTokenModal", isOpen)}
      />
    </>
  );
};
