import { useState } from "react";
import { LockKeyholeIcon, RefreshCwIcon, RocketIcon } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DocumentationLinkBadge,
  Tabs,
  TabsList,
  TabsTrigger
} from "@app/components/v3";
import { useOrgPermission } from "@app/context";
import {
  OrgPermissionSubjects,
  OrgRelayPermissionActions
} from "@app/context/OrgPermissionContext/types";
import { useGenerateRelayEnrollmentToken } from "@app/hooks/api/relays";
import { TRelayAuthMethodView } from "@app/hooks/api/relays/types";

import { RelayDeployCommandContent } from "./RelayDeployCommandDialog";

type Props = {
  relayId: string;
  relayName: string;
  authMethod: TRelayAuthMethodView;
};

type Enrollment = { token: string; expiresAt: string; relayId: string };

export const RelayDeploySection = ({ relayId, relayName, authMethod }: Props) => {
  const [deploymentMethod, setDeploymentMethod] = useState("cli");
  const [mintedEnrollment, setMintedEnrollment] = useState<Enrollment | null>(null);
  const { mutateAsync: mint, isPending: isMinting } = useGenerateRelayEnrollmentToken();
  const { permission } = useOrgPermission();
  const enrollment = mintedEnrollment?.relayId === relayId ? mintedEnrollment : null;
  const canEditRelay = permission.can(
    OrgRelayPermissionActions.EditRelays,
    OrgPermissionSubjects.Relay
  );

  if (authMethod.method === "identity") return null;

  const showDeploymentControls = authMethod.method === "aws" || Boolean(enrollment);

  const handleGenerate = async () => {
    try {
      const result = await mint({ relayId });
      setMintedEnrollment({ ...result, relayId });
    } catch {
      createNotification({ type: "error", text: "生成注册令牌失败" });
    }
  };

  return (
    <Tabs value={deploymentMethod} onValueChange={setDeploymentMethod} className="min-w-0">
      <Card className="min-w-0" aria-labelledby="relay-deployment-title">
        <CardHeader>
          <CardTitle>
            <h2 id="relay-deployment-title">部署</h2>
            <DocumentationLinkBadge href="https://infisical.com/docs/cli/overview" />
          </CardTitle>
          <CardDescription>在目标主机上运行此中继。</CardDescription>
          {canEditRelay && showDeploymentControls && (
            <CardAction>
              <TabsList variant="filled" aria-label="部署方式">
                <TabsTrigger value="cli">CLI</TabsTrigger>
                <TabsTrigger value="systemd">系统服务</TabsTrigger>
              </TabsList>
            </CardAction>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {!canEditRelay ? (
            <Alert variant="warning" appearance="borderless">
              <LockKeyholeIcon />
              <AlertTitle>访问受限</AlertTitle>
              <AlertDescription>
                您无权生成中继部署命令。
              </AlertDescription>
            </Alert>
          ) : (
            <>
              {authMethod.method === "aws" && (
                <RelayDeployCommandContent
                  relayId={relayId}
                  relayName={relayName}
                  authMethod="aws"
                />
              )}

              {authMethod.method === "token" && !enrollment && (
                <Button
                  variant="neutral"
                  size="sm"
                  isPending={isMinting}
                  isDisabled={isMinting}
                  onClick={handleGenerate}
                >
                  <RocketIcon className="size-4" />
                  生成部署命令
                </Button>
              )}

              {authMethod.method === "token" && enrollment && (
                <>
                  <RelayDeployCommandContent
                    relayId={relayId}
                    relayName={relayName}
                    authMethod="token"
                    enrollmentToken={enrollment.token}
                    expiresAt={enrollment.expiresAt}
                  />
                  <Button
                    variant="neutral"
                    size="sm"
                    isPending={isMinting}
                    isDisabled={isMinting}
                    onClick={handleGenerate}
                  >
                    <RefreshCwIcon className="size-4" />
                    重新生成命令
                  </Button>
                </>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </Tabs>
  );
};
