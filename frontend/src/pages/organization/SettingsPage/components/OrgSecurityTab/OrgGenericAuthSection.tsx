import { MfaEnforcementUpgradeIntent, UpgradeGate } from "@app/components/license/UpgradeGate";
import { MFA_METHOD_LABELS } from "@app/components/mfa/setup";
import { createNotification } from "@app/components/notifications";
import { OrgPermissionCan } from "@app/components/permissions";
import {
  Badge,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Combobox,
  Field,
  FieldDescription,
  FieldLabel,
  Toggle
} from "@app/components/v3";
import {
  OrgPermissionActions,
  OrgPermissionSubjects,
  useOrganization,
  useSubscription
} from "@app/context";
import { useUpdateOrg } from "@app/hooks/api";
import { MfaMethod } from "@app/hooks/api/auth/types";
import { useFetchServerStatus } from "@app/hooks/api/serverDetails";
import { usePopUp } from "@app/hooks/usePopUp";

type TMfaMethodOption = { value: MfaMethod; label: string };

const MFA_METHOD_OPTIONS: TMfaMethodOption[] = [
  MfaMethod.WEBAUTHN,
  MfaMethod.TOTP,
  MfaMethod.EMAIL
].map((value) => ({ value, label: MFA_METHOD_LABELS[value] }));

export const OrgGenericAuthSection = () => {
  const { currentOrg } = useOrganization();
  const { subscription } = useSubscription();
  const { popUp, handlePopUpOpen, handlePopUpToggle } = usePopUp(["upgradePlan"] as const);

  const { mutateAsync } = useUpdateOrg();
  const { data: serverDetails } = useFetchServerStatus();

  // Email codes need SMTP, and the backend refuses to enforce a list that allows email without it.
  const isEmailAvailable = serverDetails?.emailConfigured ?? true;

  // An org that never picked a method has no list and enforces email, the same fallback the backend uses.
  const allowedMethods = currentOrg?.allowedMfaMethods?.length
    ? currentOrg.allowedMfaMethods
    : [MfaMethod.EMAIL];
  const selectedOptions = MFA_METHOD_OPTIONS.filter((option) =>
    allowedMethods.includes(option.value)
  );

  const handleEnforceMfaToggle = async (value: boolean) => {
    if (!currentOrg?.id) return;
    if (!subscription?.enforceMfa) {
      handlePopUpOpen("upgradePlan");
      return;
    }
    if (value && !isEmailAvailable && allowedMethods.includes(MfaMethod.EMAIL)) {
      createNotification({
        text: "在强制启用 MFA 之前，请先从允许的方式中移除电子邮件。此实例尚未配置 SMTP。",
        type: "error"
      });
      return;
    }

    await mutateAsync({
      orgId: currentOrg?.id,
      enforceMfa: value
    });

    createNotification({
      text: `已成功 ${value ? "enforced" : "un-enforced"} MFA`,
      type: "success"
    });
  };

  const handleUpdateAllowedMfa = async (options: TMfaMethodOption[]) => {
    // Removing the last MFA method is a no-op.
    if (!currentOrg?.id || !options.length) return;
    if (!subscription?.enforceMfa) {
      handlePopUpOpen("upgradePlan");
      return;
    }

    await mutateAsync({
      orgId: currentOrg?.id,
      allowedMfaMethods: options.map((option) => option.value)
    });

    createNotification({
      text: "已更新允许的 MFA 方式",
      type: "success"
    });
  };

  return (
    <>
      <Card className="gap-0 overflow-hidden p-0">
        <CardHeader className="p-6">
          <CardTitle>
            多因素认证
            {currentOrg?.enforceMfa && <Badge variant="success">已强制执行</Badge>}
          </CardTitle>
          <CardDescription>
            要求成员使用 MFA 进行身份验证以访问组织。
          </CardDescription>
          <CardAction className="@xs:self-center">
            <OrgPermissionCan I={OrgPermissionActions.Edit} a={OrgPermissionSubjects.Sso}>
              {(isAllowed) => (
                <Toggle
                  id="enforce-org-mfa"
                  variant="org"
                  checked={currentOrg?.enforceMfa ?? false}
                  onCheckedChange={handleEnforceMfaToggle}
                  disabled={!isAllowed}
                  aria-label="切换 MFA 强制执行"
                />
              )}
            </OrgPermissionCan>
          </CardAction>
        </CardHeader>
        <CardContent className="max-w-lg px-6 pb-6">
          <OrgPermissionCan I={OrgPermissionActions.Edit} a={OrgPermissionSubjects.Sso}>
            {(isAllowed) => (
              <Field>
                <FieldLabel htmlFor="org-mfa-methods">允许的 MFA 方式</FieldLabel>
                <Combobox
                  id="org-mfa-methods"
                  multiple
                  isClearable={false}
                  isDisabled={!isAllowed}
                  value={selectedOptions}
                  onValueChange={handleUpdateAllowedMfa}
                  options={MFA_METHOD_OPTIONS}
                  isOptionDisabled={(option) =>
                    option.value === MfaMethod.EMAIL && !isEmailAvailable
                  }
                  getOptionValue={(option) => option.value}
                  getOptionLabel={(option) => option.label}
                  placeholder="选择方式..."
                />
                <FieldDescription>
                  强制启用 MFA 期间，成员可通过此列表中的首选方式登录。
                  {!isEmailAvailable &&
                    "由于此实例未配置 SMTP，邮件功能不可用。"}
                </FieldDescription>
              </Field>
            )}
          </OrgPermissionCan>
        </CardContent>
        <CardFooter className="min-h-8 border-t border-neutral/15 bg-neutral/5 p-4 pl-6">
          <p className="text-sm text-muted">
            {currentOrg?.enforceMfa
              ? "已强制启用 MFA。成员必须使用允许的方式之一登录。"
              : "未强制启用 MFA。成员可自行选择是否设置双重验证。"}
          </p>
        </CardFooter>
      </Card>
      <UpgradeGate
        paywallKey="organization.org-generic-auth"
        isOpen={popUp.upgradePlan.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("upgradePlan", isOpen)}
        intent={{
          ...MfaEnforcementUpgradeIntent,
          isEnterpriseFeature: false
        }}
      />
    </>
  );
};
