import { useEffect, useState } from "react";
import { subject } from "@casl/ability";
import { LockIcon, Trash2Icon } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import { VariablePermissionCan } from "@app/components/permissions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  Badge,
  Button,
  Field,
  FieldContent,
  FieldLabel,
  Input,
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import {
  OrgPermissionIdentityActions,
  OrgPermissionSubjects,
  ProjectPermissionIdentityActions,
  ProjectPermissionSub,
  useOrganization
} from "@app/context";
import { usePopUp, useRouteProjectId, useScopeVariant } from "@app/hooks";
import {
  IdentityAuthMethod,
  identityAuthToNameMap,
  useDeleteIdentityAliCloudAuth,
  useDeleteIdentityAwsAuth,
  useDeleteIdentityAzureAuth,
  useDeleteIdentityGcpAuth,
  useDeleteIdentityJwtAuth,
  useDeleteIdentityKubernetesAuth,
  useDeleteIdentityLdapAuth,
  useDeleteIdentityOciAuth,
  useDeleteIdentityOidcAuth,
  useDeleteIdentitySpiffeAuth,
  useDeleteIdentityTlsCertAuth,
  useDeleteIdentityTokenAuth,
  useDeleteIdentityUniversalAuth
} from "@app/hooks/api";
import { IdentityAuthMethodModal } from "@app/pages/organization/AccessManagementPage/components/OrgIdentityTab/components/IdentitySection/IdentityAuthMethodModal";

import {
  IdentityAliCloudAuthContent,
  IdentityAwsAuthContent,
  IdentityAzureAuthContent,
  IdentityGcpAuthContent,
  IdentityJwtAuthContent,
  IdentityKubernetesAuthContent,
  IdentityLdapAuthContent,
  IdentityOciAuthContent,
  IdentityOidcAuthContent,
  IdentitySpiffeAuthContent,
  IdentityTlsCertAuthContent,
  IdentityTokenAuthContent,
  IdentityUniversalAuthContent
} from "./content";
import { ViewAuthMethodProps } from "./types";

const AuthMethodComponentMap: Record<
  IdentityAuthMethod,
  React.ComponentType<ViewAuthMethodProps>
> = {
  [IdentityAuthMethod.UNIVERSAL_AUTH]: IdentityUniversalAuthContent,
  [IdentityAuthMethod.TOKEN_AUTH]: IdentityTokenAuthContent,
  [IdentityAuthMethod.TLS_CERT_AUTH]: IdentityTlsCertAuthContent,
  [IdentityAuthMethod.KUBERNETES_AUTH]: IdentityKubernetesAuthContent,
  [IdentityAuthMethod.LDAP_AUTH]: IdentityLdapAuthContent,
  [IdentityAuthMethod.OCI_AUTH]: IdentityOciAuthContent,
  [IdentityAuthMethod.OIDC_AUTH]: IdentityOidcAuthContent,
  [IdentityAuthMethod.GCP_AUTH]: IdentityGcpAuthContent,
  [IdentityAuthMethod.AWS_AUTH]: IdentityAwsAuthContent,
  [IdentityAuthMethod.ALICLOUD_AUTH]: IdentityAliCloudAuthContent,
  [IdentityAuthMethod.AZURE_AUTH]: IdentityAzureAuthContent,
  [IdentityAuthMethod.JWT_AUTH]: IdentityJwtAuthContent,
  [IdentityAuthMethod.SPIFFE_AUTH]: IdentitySpiffeAuthContent
};

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  identityId: string;
  identityName: string;
  authMethod: IdentityAuthMethod;
  allAuthMethods: IdentityAuthMethod[];
  isLockedOut: boolean;
  onMutated: () => void;
};

type RevokeArgs = { identityId: string; projectId?: string; organizationId?: string };
type RevokeFn = (args: RevokeArgs) => Promise<unknown>;

export const IdentityAuthMethodSheet = ({
  open,
  onOpenChange,
  identityId,
  identityName,
  authMethod,
  allAuthMethods,
  isLockedOut,
  onMutated
}: Props) => {
  const projectId = useRouteProjectId();
  const { currentOrg } = useOrganization();
  const orgId = currentOrg?.id || "";
  const scopeVariant = useScopeVariant();

  const { popUp, handlePopUpOpen, handlePopUpToggle } = usePopUp([
    "revokeAuthMethod",
    "identityAuthMethod",
    "upgradePlan"
  ] as const);

  const [removeConfirmInput, setRemoveConfirmInput] = useState("");
  const isRemoveDialogOpen = popUp.revokeAuthMethod.isOpen;

  useEffect(() => {
    if (!isRemoveDialogOpen) setRemoveConfirmInput("");
  }, [isRemoveDialogOpen]);

  const isRemoveConfirmed = removeConfirmInput === "confirm";

  const { mutateAsync: revokeUniversal } = useDeleteIdentityUniversalAuth();
  const { mutateAsync: revokeToken } = useDeleteIdentityTokenAuth();
  const { mutateAsync: revokeKubernetes } = useDeleteIdentityKubernetesAuth();
  const { mutateAsync: revokeGcp } = useDeleteIdentityGcpAuth();
  const { mutateAsync: revokeTlsCert } = useDeleteIdentityTlsCertAuth();
  const { mutateAsync: revokeAws } = useDeleteIdentityAwsAuth();
  const { mutateAsync: revokeAzure } = useDeleteIdentityAzureAuth();
  const { mutateAsync: revokeAliCloud } = useDeleteIdentityAliCloudAuth();
  const { mutateAsync: revokeOci } = useDeleteIdentityOciAuth();
  const { mutateAsync: revokeOidc } = useDeleteIdentityOidcAuth();
  const { mutateAsync: revokeJwt } = useDeleteIdentityJwtAuth();
  const { mutateAsync: revokeSpiffe } = useDeleteIdentitySpiffeAuth();
  const { mutateAsync: revokeLdap } = useDeleteIdentityLdapAuth();

  const revokeMap: Record<IdentityAuthMethod, RevokeFn> = {
    [IdentityAuthMethod.UNIVERSAL_AUTH]: revokeUniversal as RevokeFn,
    [IdentityAuthMethod.TOKEN_AUTH]: revokeToken as RevokeFn,
    [IdentityAuthMethod.KUBERNETES_AUTH]: revokeKubernetes as RevokeFn,
    [IdentityAuthMethod.GCP_AUTH]: revokeGcp as RevokeFn,
    [IdentityAuthMethod.TLS_CERT_AUTH]: revokeTlsCert as RevokeFn,
    [IdentityAuthMethod.AWS_AUTH]: revokeAws as RevokeFn,
    [IdentityAuthMethod.AZURE_AUTH]: revokeAzure as RevokeFn,
    [IdentityAuthMethod.ALICLOUD_AUTH]: revokeAliCloud as RevokeFn,
    [IdentityAuthMethod.OCI_AUTH]: revokeOci as RevokeFn,
    [IdentityAuthMethod.OIDC_AUTH]: revokeOidc as RevokeFn,
    [IdentityAuthMethod.JWT_AUTH]: revokeJwt as RevokeFn,
    [IdentityAuthMethod.SPIFFE_AUTH]: revokeSpiffe as RevokeFn,
    [IdentityAuthMethod.LDAP_AUTH]: revokeLdap as RevokeFn
  };

  const handleDelete = async () => {
    if (!isRemoveConfirmed) return;

    await revokeMap[authMethod]({
      identityId,
      ...(projectId ? { projectId } : { organizationId: orgId })
    });

    createNotification({
      text: "成功移除身份验证方式",
      type: "success"
    });
    handlePopUpToggle("revokeAuthMethod", false);
    onMutated();
    onOpenChange(false);
  };

  const Content = AuthMethodComponentMap[authMethod];

  const isEditOpen = Boolean(popUp.identityAuthMethod.isOpen);

  return (
    <>
      <Sheet open={open && !isEditOpen} onOpenChange={onOpenChange}>
        <SheetContent side="right" className="flex flex-col sm:max-w-2xl">
          <SheetHeader className="border-b pr-12">
            <SheetTitle className="flex items-center gap-2">
              {identityAuthToNameMap[authMethod]}
              {isLockedOut && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Badge isSquare variant="danger">
                      <LockIcon />
                    </Badge>
                  </TooltipTrigger>
                  <TooltipContent>认证方式存在生效中的锁定</TooltipContent>
                </Tooltip>
              )}
            </SheetTitle>
          </SheetHeader>
          <div className="flex thin-scrollbar flex-1 flex-col overflow-y-auto p-4">
            <Content identityId={identityId} isLockedOut={isLockedOut} onMutated={onMutated} />
          </div>
          <SheetFooter className="justify-between border-t">
            <VariablePermissionCan
              type={projectId ? "project" : "org"}
              I={
                projectId
                  ? ProjectPermissionIdentityActions.EditAuth
                  : OrgPermissionIdentityActions.EditAuth
              }
              a={
                projectId
                  ? subject(ProjectPermissionSub.Identity, { identityId })
                  : OrgPermissionSubjects.Identity
              }
            >
              {(isAllowed) => (
                <Button
                  isDisabled={!isAllowed}
                  variant={scopeVariant}
                  onClick={() =>
                    handlePopUpOpen("identityAuthMethod", {
                      identityId,
                      name: identityName,
                      allAuthMethods,
                      authMethod
                    })
                  }
                >
                  编辑
                </Button>
              )}
            </VariablePermissionCan>
            <VariablePermissionCan
              type={projectId ? "project" : "org"}
              I={
                projectId
                  ? ProjectPermissionIdentityActions.Delete
                  : OrgPermissionIdentityActions.Delete
              }
              a={
                projectId
                  ? subject(ProjectPermissionSub.Identity, { identityId })
                  : OrgPermissionSubjects.Identity
              }
            >
              {(isAllowed) => (
                <Button
                  isDisabled={!isAllowed}
                  variant="danger"
                  onClick={() => handlePopUpOpen("revokeAuthMethod")}
                >
                  移除
                </Button>
              )}
            </VariablePermissionCan>
          </SheetFooter>

          <AlertDialog
            open={isRemoveDialogOpen}
            onOpenChange={(isOpen) => handlePopUpToggle("revokeAuthMethod", isOpen)}
          >
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogMedia>
                  <Trash2Icon />
                </AlertDialogMedia>
                <AlertDialogTitle>
                  确定要移除 {identityAuthToNameMap[authMethod]} 在此身份上吗？
                </AlertDialogTitle>
                <AlertDialogDescription>此操作不可逆。</AlertDialogDescription>
              </AlertDialogHeader>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleDelete();
                }}
              >
                <Field>
                  <FieldLabel htmlFor="remove-auth-confirm">
                    类型 <span className="font-bold text-foreground">确认</span> 执行此操作
                  </FieldLabel>
                  <FieldContent>
                    <Input
                      id="remove-auth-confirm"
                      value={removeConfirmInput}
                      onChange={(e) => setRemoveConfirmInput(e.target.value)}
                      placeholder="在此输入 confirm"
                      autoComplete="off"
                    />
                  </FieldContent>
                </Field>
              </form>
              <AlertDialogFooter>
                <AlertDialogCancel>取消</AlertDialogCancel>
                <AlertDialogAction
                  variant="danger"
                  onClick={handleDelete}
                  isDisabled={!isRemoveConfirmed}
                >
                  移除
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </SheetContent>
      </Sheet>
      <IdentityAuthMethodModal
        popUp={popUp}
        handlePopUpOpen={handlePopUpOpen}
        handlePopUpToggle={handlePopUpToggle}
      />
    </>
  );
};
