import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { format } from "date-fns";
import { CheckIcon, ClipboardListIcon, PencilIcon, TriangleAlertIcon } from "lucide-react";

import { copyToClipboardOrNotify, createNotification } from "@app/components/notifications";
import { OrgPermissionCan } from "@app/components/permissions";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Detail,
  DetailGroup,
  DetailGroupHeader,
  DetailLabel,
  DetailValue,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldContent,
  FieldLabel,
  IconButton,
  Input,
  Separator
} from "@app/components/v3";
import { useOrganization } from "@app/context";
import {
  OrgPermissionSubjects,
  OrgRelayPermissionActions
} from "@app/context/OrgPermissionContext/types";
import { useTimedReset } from "@app/hooks";
import { useUpdateRelay } from "@app/hooks/api/relays";
import { TRelayWithAuthMethod } from "@app/hooks/api/relays/types";

import { NetworkingAuthMethodForm } from "../../../components/NetworkingAuthMethodForm";

const HealthBadge = ({ relay }: { relay: TRelayWithAuthMethod }) => {
  if (!relay.heartbeat) {
    return <Badge variant="warning">未注册</Badge>;
  }
  const lastHeartbeat = new Date(relay.heartbeat);
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
  if (lastHeartbeat > oneHourAgo) {
    return <Badge variant="success">健康</Badge>;
  }
  return <Badge variant="danger">不可达</Badge>;
};

const EditGeneralModal = ({
  isOpen,
  onOpenChange,
  relayId,
  currentHost
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  relayId: string;
  currentHost: string;
}) => {
  const [host, setHost] = useState(currentHost);
  const { mutateAsync: updateRelay, isPending } = useUpdateRelay();
  const { isSubOrganization } = useOrganization();

  const onSubmit = async () => {
    if (!host.trim()) return;
    try {
      await updateRelay({ relayId, host: host.trim() });
      createNotification({ type: "success", text: "中继已更新" });
      onOpenChange(false);
    } catch {
      createNotification({ type: "error", text: "更新中继失败" });
    }
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (open) setHost(currentHost);
        onOpenChange(open);
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>编辑中继</DialogTitle>
          <DialogDescription>更新中继主机地址。</DialogDescription>
        </DialogHeader>
        <Field>
          <FieldLabel>主机</FieldLabel>
          <FieldContent>
            <Input
              value={host}
              onChange={(e) => setHost(e.target.value)}
              placeholder="10.0.0.5 或 relay.example.com"
            />
          </FieldContent>
        </Field>
        <DialogFooter className="gap-2 sm:gap-2">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button
            variant={isSubOrganization ? "sub-org" : "org"}
            isPending={isPending}
            isDisabled={isPending || !host.trim() || host.trim() === currentHost}
            onClick={onSubmit}
          >
            更新
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export const RelayDetailsCard = ({ relay }: { relay: TRelayWithAuthMethod }) => {
  const [, isCopyingId, setCopyTextId] = useTimedReset<string>({
    initialState: "Copy ID to clipboard"
  });
  const [generalModalOpen, setGeneralModalOpen] = useState(false);
  const { currentOrg } = useOrganization();
  const orgId = currentOrg?.id || "";
  const { mutateAsync: updateRelayAuthMethod, isPending: isUpdatingAuthMethod } = useUpdateRelay();

  const { authMethod } = relay;
  const isIdentityRelay = authMethod.method === "identity";

  return (
    <>
      <Card className="w-full">
        <CardHeader className="border-b">
          <CardTitle>详情</CardTitle>
        </CardHeader>
        <CardContent>
          <DetailGroup>
            <DetailGroupHeader className="flex items-center justify-between">
              常规
              <OrgPermissionCan
                I={OrgRelayPermissionActions.EditRelays}
                a={OrgPermissionSubjects.Relay}
              >
                {(isAllowed) => (
                  <IconButton
                    size="xs"
                    variant="ghost-muted"
                    aria-label="编辑常规设置"
                    isDisabled={!isAllowed}
                    onClick={() => setGeneralModalOpen(true)}
                  >
                    <PencilIcon />
                  </IconButton>
                )}
              </OrgPermissionCan>
            </DetailGroupHeader>
            <Detail>
              <DetailLabel>ID</DetailLabel>
              <DetailValue className="flex items-center gap-x-1">
                <span className="font-mono text-xs">{relay.id}</span>
                <IconButton
                  aria-label="复制中继 ID"
                  onClick={async () => {
                    if (!(await copyToClipboardOrNotify(relay.id))) return;
                    setCopyTextId("Copied");
                  }}
                  variant="ghost"
                  size="xs"
                >
                  {isCopyingId ? <CheckIcon /> : <ClipboardListIcon className="text-label" />}
                </IconButton>
              </DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>主机</DetailLabel>
              <DetailValue>{relay.host}</DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>健康</DetailLabel>
              <DetailValue>
                <HealthBadge relay={relay} />
              </DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>上次心跳</DetailLabel>
              <DetailValue>
                {relay.heartbeat ? (
                  format(new Date(relay.heartbeat), "PPpp")
                ) : (
                  <span className="text-muted">&mdash;</span>
                )}
              </DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>已创建</DetailLabel>
              <DetailValue>{format(new Date(relay.createdAt), "PPpp")}</DetailValue>
            </Detail>
          </DetailGroup>
          <Separator className="my-4" />
          <DetailGroup>
            <DetailGroupHeader>认证</DetailGroupHeader>
            {isIdentityRelay && (
              <Alert variant="warning">
                <TriangleAlertIcon />
                <AlertTitle>已通过机器身份认证（旧版）</AlertTitle>
                <AlertDescription>
                  <p>
                    此中继仍在使用机器身份。建议创建新中继。
                  </p>
                  <Link
                    to="/organizations/$orgId/networking"
                    params={{ orgId }}
                    search={{ selectedTab: "relays" }}
                    className="underline underline-offset-4"
                  >
                    创建新中继
                  </Link>
                </AlertDescription>
              </Alert>
            )}
            {!isIdentityRelay && (
              <OrgPermissionCan
                I={OrgRelayPermissionActions.EditRelays}
                a={OrgPermissionSubjects.Relay}
              >
                {(isAllowed) => (
                  <NetworkingAuthMethodForm
                    currentMethod={authMethod}
                    isDisabled={!isAllowed}
                    isPending={isUpdatingAuthMethod}
                    onUpdate={async (form) => {
                      try {
                        await updateRelayAuthMethod({
                          relayId: relay.id,
                          authMethod:
                            form.method === "aws"
                              ? {
                                  method: "aws",
                                  allowedPrincipalArns: form.allowedPrincipalArns,
                                  allowedAccountIds: form.allowedAccountIds
                                }
                              : { method: "token" }
                        });
                        createNotification({ type: "success", text: "身份验证方式已更新" });
                        return true;
                      } catch {
                        createNotification({
                          type: "error",
                          text: "更新认证方式失败"
                        });
                        return false;
                      }
                    }}
                  />
                )}
              </OrgPermissionCan>
            )}
            {authMethod.method === "identity" && authMethod.config.identityName && (
              <Detail>
                <DetailLabel>机器身份</DetailLabel>
                <DetailValue>{authMethod.config.identityName}</DetailValue>
              </Detail>
            )}
          </DetailGroup>
        </CardContent>
      </Card>

      <EditGeneralModal
        isOpen={generalModalOpen}
        onOpenChange={setGeneralModalOpen}
        relayId={relay.id}
        currentHost={relay.host}
      />
    </>
  );
};
