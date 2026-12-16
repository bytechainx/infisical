import { ShieldCheck } from "lucide-react";

import { GatewayPoolsUpgradeIntent, UpgradeGate } from "@app/components/license/UpgradeGate";
import { createNotification } from "@app/components/notifications";
import { OrgPermissionCan } from "@app/components/permissions";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldTitle,
  Toggle
} from "@app/components/v3";
import {
  OrgPermissionActions,
  OrgPermissionSubjects,
  useOrganization,
  useSubscription
} from "@app/context";
import { usePopUp, useScopeVariant } from "@app/hooks";
import { useUpdateOrg } from "@app/hooks/api/organization/queries";

export const GatewayPoliciesSection = () => {
  const scopeVariant = useScopeVariant();
  const { currentOrg } = useOrganization();
  const { subscription } = useSubscription();
  const { mutateAsync: updateOrg, isPending } = useUpdateOrg();
  const { popUp, handlePopUpOpen, handlePopUpToggle } = usePopUp(["upgradePlan"] as const);

  const isPoolRequired = Boolean(currentOrg?.requireGatewayPools);

  const handleToggle = async (state: boolean) => {
    if (!currentOrg?.id) return;

    if (state && !subscription?.gatewayPool) {
      handlePopUpOpen("upgradePlan");
      return;
    }

    await updateOrg({ orgId: currentOrg.id, requireGatewayPools: state });

    createNotification({
      text: state
        ? "此组织中的资源现需使用网关池"
        : "此组织中的资源现可使用独立网关",
      type: "success"
    });
  };

  return (
    <>
      <Card>
        <CardHeader className="border-b">
          <CardTitle>
            <ShieldCheck className="size-4 text-accent" />
            强制执行
            {isPoolRequired && <Badge variant="success">启用</Badge>}
          </CardTitle>
          <CardDescription>
            控制您组织中的资源如何使用网关。
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <Field orientation="horizontal">
              <FieldContent>
                <FieldTitle>需要网关池</FieldTitle>
                <FieldDescription>
                  仅允许资源通过网关池连接，不允许通过单个网关连接。已在使用单个网关的资源将继续正常工作。
                </FieldDescription>
              </FieldContent>
              <OrgPermissionCan I={OrgPermissionActions.Edit} a={OrgPermissionSubjects.Settings}>
                {(isAllowed) => (
                  <Toggle
                    id="require-gateway-pools"
                    variant={scopeVariant}
                    checked={isPoolRequired}
                    onCheckedChange={handleToggle}
                    disabled={!isAllowed || isPending}
                  />
                )}
              </OrgPermissionCan>
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>
      <UpgradeGate
        paywallKey="organization.gateway.require-pools"
        isOpen={popUp.upgradePlan.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("upgradePlan", isOpen)}
        intent={GatewayPoolsUpgradeIntent}
      />
    </>
  );
};
