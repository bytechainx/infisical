import { Globe, Plus } from "lucide-react";

import { OrgPermissionCan, PermissionDeniedBanner } from "@app/components/permissions";
import {
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DocumentationLinkBadge
} from "@app/components/v3";
import {
  OrgPermissionEmailDomainActions,
  OrgPermissionSubjects,
  useOrgPermission,
  useSubscription
} from "@app/context";
import { TEmailDomain } from "@app/hooks/api";
import { UsePopUpState } from "@app/hooks/usePopUp";

import { AddEmailDomainModal } from "./AddEmailDomainModal";
import { EmailDomainVerificationModal } from "./EmailDomainVerificationModal";
import { OrgEmailDomainsTable } from "./OrgEmailDomainsTable";

type EmailDomainPopUps = ["addDomain", "verifyDomain"];

type Props = {
  popUp: UsePopUpState<EmailDomainPopUps>;
  handlePopUpOpen: (popUpName: keyof UsePopUpState<EmailDomainPopUps>, data?: unknown) => void;
  handlePopUpClose: (popUpName: keyof UsePopUpState<EmailDomainPopUps>) => void;
  handlePopUpToggle: (popUpName: keyof UsePopUpState<EmailDomainPopUps>, state?: boolean) => void;
};

export const OrgEmailDomainsSection = ({
  popUp,
  handlePopUpOpen,
  handlePopUpClose,
  handlePopUpToggle
}: Props) => {
  const { permission } = useOrgPermission();
  const { subscription } = useSubscription();

  const hasEmailDomainVerification = Boolean(subscription?.emailDomainVerification);

  const handleVerifyDomain = (emailDomain: TEmailDomain) =>
    handlePopUpOpen("verifyDomain", emailDomain);

  const renderBody = () => {
    if (!hasEmailDomainVerification) {
      return (
        <div className="rounded-md border border-border bg-container p-6 text-center">
          <p className="text-sm text-foreground">
            您当前的套餐不包含邮箱域名验证功能。
          </p>
          <p className="mt-1 text-xs text-accent">
            升级您的方案以验证用于 SSO 和身份提供商强制执行的邮箱域名。
          </p>
        </div>
      );
    }

    if (!permission.can(OrgPermissionEmailDomainActions.Read, OrgPermissionSubjects.EmailDomains)) {
      return (
        <PermissionDeniedBanner
          missing={[
            {
              action: OrgPermissionEmailDomainActions.Read,
              subject: OrgPermissionSubjects.EmailDomains,
              scope: "org"
            }
          ]}
        />
      );
    }

    return <OrgEmailDomainsTable onVerifyDomain={handleVerifyDomain} />;
  };

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>
            <Globe className="size-4 text-accent" />
            邮箱域名
            <DocumentationLinkBadge href="https://infisical.com/docs/documentation/platform/email-domain" />
          </CardTitle>
          <CardDescription>您的 IDP 的已验证域名。</CardDescription>
          {hasEmailDomainVerification && (
            <CardAction>
              <OrgPermissionCan
                I={OrgPermissionEmailDomainActions.Create}
                a={OrgPermissionSubjects.EmailDomains}
              >
                {(isAllowed) => (
                  <Button
                    variant="outline"
                    isDisabled={!isAllowed}
                    onClick={() => handlePopUpOpen("addDomain")}
                  >
                    <Plus />
                    添加域名
                  </Button>
                )}
              </OrgPermissionCan>
            </CardAction>
          )}
        </CardHeader>
        <CardContent>{renderBody()}</CardContent>
      </Card>
      <AddEmailDomainModal
        popUp={popUp}
        handlePopUpClose={handlePopUpClose}
        handlePopUpToggle={handlePopUpToggle}
        onCreated={handleVerifyDomain}
      />
      <EmailDomainVerificationModal
        popUp={popUp}
        handlePopUpClose={handlePopUpClose}
        handlePopUpToggle={handlePopUpToggle}
      />
    </>
  );
};
