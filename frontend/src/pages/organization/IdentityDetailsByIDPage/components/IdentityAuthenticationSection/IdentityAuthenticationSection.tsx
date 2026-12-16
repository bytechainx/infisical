import { PlusIcon } from "lucide-react";

import { OrgPermissionCan } from "@app/components/permissions";
import {
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle
} from "@app/components/v3";
import { OrgPermissionIdentityActions, OrgPermissionSubjects, useOrganization } from "@app/context";
import { IdentityAuthMethod, useGetOrgIdentityMembershipById } from "@app/hooks/api";
import { UsePopUpState } from "@app/hooks/usePopUp";
import { IdentityAuthMethodsTable } from "@app/views/IdentityAuthMethods";

type Props = {
  identityId: string;
  handlePopUpOpen: (
    popUpName: keyof UsePopUpState<["identityAuthMethod", "viewAuthMethod"]>,
    data?: object | IdentityAuthMethod
  ) => void;
};

export const IdentityAuthenticationSection = ({ identityId, handlePopUpOpen }: Props) => {
  const { data, refetch } = useGetOrgIdentityMembershipById(identityId);

  const { isSubOrganization } = useOrganization();

  const hasAuthMethods = Boolean(data?.identity.authMethods.length);

  return data ? (
    <Card>
      <CardHeader>
        <CardTitle>认证</CardTitle>
        <CardDescription>配置认证方式</CardDescription>
        {hasAuthMethods &&
          !Object.values(IdentityAuthMethod).every((method) =>
            data.identity.authMethods.includes(method)
          ) && (
            <CardAction>
              <OrgPermissionCan
                I={OrgPermissionIdentityActions.EditAuth}
                a={OrgPermissionSubjects.Identity}
              >
                {(isAllowed) => (
                  <Button
                    variant="outline"
                    isFullWidth
                    size="xs"
                    isDisabled={!isAllowed}
                    onClick={() => {
                      handlePopUpOpen("identityAuthMethod", {
                        identityId: data.identity.id,
                        name: data.identity.name,
                        allAuthMethods: data.identity.authMethods
                      });
                    }}
                  >
                    <PlusIcon />
                    添加认证方式
                  </Button>
                )}
              </OrgPermissionCan>
            </CardAction>
          )}
      </CardHeader>
      <CardContent>
        {data.identity.authMethods.length > 0 ? (
          <IdentityAuthMethodsTable
            identityId={identityId}
            identityName={data.identity.name}
            authMethods={data.identity.authMethods}
            activeLockoutAuthMethods={data.identity.activeLockoutAuthMethods}
            onMutated={refetch}
          />
        ) : (
          <Empty className="border">
            <EmptyHeader>
              <EmptyTitle>此机器身份未配置任何认证方式</EmptyTitle>
              <EmptyDescription>添加身份验证方式以使用此机器身份</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <OrgPermissionCan
                I={OrgPermissionIdentityActions.EditAuth}
                a={OrgPermissionSubjects.Identity}
              >
                {(isAllowed) => (
                  <Button
                    variant={isSubOrganization ? "sub-org" : "org"}
                    size="xs"
                    isDisabled={!isAllowed}
                    onClick={() => {
                      handlePopUpOpen("identityAuthMethod", {
                        identityId,
                        name: data.identity.name,
                        allAuthMethods: data.identity.authMethods
                      });
                    }}
                  >
                    <PlusIcon />
                    添加认证方式
                  </Button>
                )}
              </OrgPermissionCan>
            </EmptyContent>
          </Empty>
        )}
      </CardContent>
    </Card>
  ) : (
    <div />
  );
};
