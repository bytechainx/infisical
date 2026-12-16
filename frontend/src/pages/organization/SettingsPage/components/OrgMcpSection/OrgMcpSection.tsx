import { useState } from "react";

import { createNotification } from "@app/components/notifications";
import { OrgPermissionCan } from "@app/components/permissions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DocumentationLinkBadge,
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldSeparator,
  FieldTitle,
  Toggle
} from "@app/components/v3";
import { OrgPermissionActions, OrgPermissionSubjects, useOrganization } from "@app/context";
import { useUpdateOrg } from "@app/hooks/api";

import { OrgMcpConnections } from "./OrgMcpConnections";

export const OrgMcpSection = () => {
  const { currentOrg } = useOrganization();
  const { mutateAsync, isPending } = useUpdateOrg();
  const [isTurnOffOpen, setIsTurnOffOpen] = useState(false);

  const updateMcpEnabled = async (mcpEnabled: boolean) => {
    await mutateAsync({ orgId: currentOrg.id, mcpEnabled });
    setIsTurnOffOpen(false);
    createNotification({
      text: `MCP 访问已${mcpEnabled ? "on" : "off"}`,
      type: "success"
    });
  };

  return (
    <>
      <Card>
        <CardHeader className="border-b">
          <CardTitle>
            Infisical MCP
            <DocumentationLinkBadge href="https://infisical.com/docs/documentation/platform/mcp-server" />
          </CardTitle>
          <CardDescription>
            控制成员如何通过 Infisical MCP 服务器将 AI 工具连接到此组织。
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <Field orientation="horizontal">
              <FieldContent>
                <FieldTitle>允许 MCP 客户端</FieldTitle>
                <FieldDescription>
                  成员可以连接 AI 工具，并在其自身权限范围内使用。
                </FieldDescription>
              </FieldContent>
              <OrgPermissionCan I={OrgPermissionActions.Edit} a={OrgPermissionSubjects.Settings}>
                {(isAllowed) => (
                  <Toggle
                    id="org-mcp-enabled"
                    variant="org"
                    checked={currentOrg.mcpEnabled}
                    onCheckedChange={(checked) =>
                      checked ? updateMcpEnabled(true) : setIsTurnOffOpen(true)
                    }
                    disabled={!isAllowed || isPending}
                    aria-label="允许 MCP 客户端"
                  />
                )}
              </OrgPermissionCan>
            </Field>
            <FieldSeparator />
            <OrgMcpConnections />
          </FieldGroup>
        </CardContent>
      </Card>
      <AlertDialog isPending={isPending} open={isTurnOffOpen} onOpenChange={setIsTurnOffOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>关闭 MCP 访问？</AlertDialogTitle>
            <AlertDialogDescription>
              成员的 MCP 客户端将立即停止工作，且任何人都无法连接新客户端。现有连接将被保留，并在您重新开启 MCP 访问时恢复工作。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="danger"
              onClick={(event) => {
                event.preventDefault();
                updateMcpEnabled(false);
              }}
            >
              关闭
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
