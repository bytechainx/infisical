import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate } from "@tanstack/react-router";
import { z } from "zod";

import { CustomRolesUpgradeIntent, UpgradeGate } from "@app/components/license/UpgradeGate";
import { createNotification } from "@app/components/notifications";
import { RoleOptionContent } from "@app/components/roles";
import {
  Button,
  Combobox,
  Field,
  FieldContent,
  FieldError,
  FieldLabel,
  Input,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  Tabs,
  TabsList,
  TabsTrigger
} from "@app/components/v3";
import { useOrganization, useSubscription } from "@app/context";
import { findOrgMembershipRole, isCustomOrgRole } from "@app/helpers/roles";
import { useScopeVariant } from "@app/hooks";
import { useCreateOrgIdentity, useGetOrgRoles } from "@app/hooks/api";
import { useAddIdentityUniversalAuth } from "@app/hooks/api/identities";
import { usePopUp } from "@app/hooks/usePopUp";

import { OrgIdentityLinkForm } from "./OrgIdentityLinkForm";

enum IdentityWizardSteps {
  CreateIdentity = "create-identity",
  LinkIdentity = "link-identity"
}

const schema = z.object({
  name: z.string().min(1, "必填"),
  role: z.object({ slug: z.string(), name: z.string() })
});

type FormData = z.infer<typeof schema>;

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

const CreateOrgIdentityForm = ({ onClose }: { onClose: () => void }) => {
  const scopeVariant = useScopeVariant();
  const navigate = useNavigate();
  const { currentOrg } = useOrganization();
  const orgId = currentOrg?.id || "";
  const { subscription } = useSubscription();
  const {
    popUp: upgradePlanPopUp,
    handlePopUpOpen: handleUpgradePlanPopUpOpen,
    handlePopUpToggle: handleUpgradePlanPopUpToggle
  } = usePopUp(["upgradePlan"] as const);

  const { data: roles } = useGetOrgRoles(orgId);

  const { mutateAsync: createMutateAsync } = useCreateOrgIdentity();
  const { mutateAsync: addMutateAsync } = useAddIdentityUniversalAuth();

  const {
    control,
    handleSubmit,
    reset,
    formState: { isSubmitting }
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { name: "" }
  });

  useEffect(() => {
    if (!roles?.length) return;
    reset({
      name: "",
      role: findOrgMembershipRole(roles, currentOrg!.defaultMembershipRole)
    });
  }, [roles]);

  const onFormSubmit = async ({ name, role }: FormData) => {
    if (role?.slug && isCustomOrgRole(role.slug) && subscription && !subscription?.rbac) {
      handleUpgradePlanPopUpOpen("upgradePlan");
      return;
    }

    const { id: createdId } = await createMutateAsync({
      name,
      role: role.slug || undefined,
      hasDeleteProtection: true,
      organizationId: orgId
    });

    await addMutateAsync({
      organizationId: orgId,
      identityId: createdId,
      clientSecretTrustedIps: [{ ipAddress: "0.0.0.0/0" }, { ipAddress: "::/0" }],
      accessTokenTrustedIps: [{ ipAddress: "0.0.0.0/0" }, { ipAddress: "::/0" }],
      accessTokenTTL: 2592000,
      accessTokenMaxTTL: 2592000,
      accessTokenNumUsesLimit: 0,
      accessTokenPeriod: 0,
      lockoutEnabled: true,
      lockoutThreshold: 3,
      lockoutDurationSeconds: 300,
      lockoutCounterResetSeconds: 30
    });

    createNotification({
      text: "机器身份创建成功",
      type: "success"
    });

    reset();
    onClose();
    navigate({
      to: "/organizations/$orgId/identities/$identityId",
      params: { identityId: createdId, orgId }
    });
  };

  return (
    <form onSubmit={handleSubmit(onFormSubmit)} className="flex flex-1 flex-col overflow-hidden">
      <div className="flex thin-scrollbar flex-1 flex-col gap-4 overflow-y-auto p-4">
        <Controller
          control={control}
          defaultValue=""
          name="name"
          render={({ field, fieldState: { error } }) => (
            <Field>
              <FieldLabel>名称</FieldLabel>
              <FieldContent>
                <Input
                  {...field}
                  autoFocus
                  placeholder="机器 1"
                  isError={Boolean(error)}
                  autoComplete="off"
                  name="machine-identity-name"
                />
              </FieldContent>
              {error && <FieldError>{error.message}</FieldError>}
            </Field>
          )}
        />
        <Controller
          control={control}
          name="role"
          render={({ field: { onChange, value }, fieldState: { error } }) => (
            <Field>
              <FieldLabel>角色</FieldLabel>
              <FieldContent>
                <Combobox
                  placeholder="选择角色..."
                  searchAriaLabel="Search roles"
                  options={roles}
                  isClearable={false}
                  onValueChange={onChange}
                  value={value}
                  getOptionValue={(option) => option.slug}
                  getOptionKeywords={(option) => [option.slug]}
                  getOptionLabel={(option) => option.name}
                  renderOption={(option) => <RoleOptionContent role={option} />}
                  isError={Boolean(error)}
                />
              </FieldContent>
              {error && <FieldError>{error.message}</FieldError>}
            </Field>
          )}
        />
      </div>
      <SheetFooter className="justify-end border-t">
        <Button type="button" variant="outline" onClick={onClose}>
          取消
        </Button>
        <Button
          type="submit"
          variant={scopeVariant}
          isPending={isSubmitting}
          isDisabled={isSubmitting}
        >
          创建
        </Button>
      </SheetFooter>
      <UpgradeGate
        paywallKey="organization.create-org-identity-sheet"
        isOpen={upgradePlanPopUp.upgradePlan.isOpen}
        onOpenChange={(isOpen) => handleUpgradePlanPopUpToggle("upgradePlan", isOpen)}
        intent={{
          ...CustomRolesUpgradeIntent,
          isEnterpriseFeature: true
        }}
      />
    </form>
  );
};

export const CreateOrgIdentitySheet = ({ isOpen, onOpenChange }: Props) => {
  const { isSubOrganization } = useOrganization();
  const [wizardStep, setWizardStep] = useState(IdentityWizardSteps.CreateIdentity);

  const handleOpenChange = (open: boolean) => {
    onOpenChange(open);
    if (!open) setWizardStep(IdentityWizardSteps.CreateIdentity);
  };

  return (
    <Sheet open={isOpen} onOpenChange={handleOpenChange}>
      <SheetContent side="right" className="flex flex-col gap-0 sm:max-w-lg">
        <SheetHeader className="border-b">
          <SheetTitle>
            {isSubOrganization
              ? "将机器身份添加到子组织"
              : "创建组织机器身份"}
          </SheetTitle>
          <SheetDescription>
            {isSubOrganization
              ? "创建新的机器身份或分配现有机器身份"
              : "在组织中创建新的机器身份"}
          </SheetDescription>
        </SheetHeader>
        {isSubOrganization && (
          <div className="flex shrink-0 flex-col gap-2 px-4 pt-4">
            <Tabs
              className="w-full"
              value={wizardStep}
              onValueChange={(value) => setWizardStep(value as IdentityWizardSteps)}
            >
              <TabsList className="w-full">
                <TabsTrigger value={IdentityWizardSteps.CreateIdentity}>新建</TabsTrigger>
                <TabsTrigger value={IdentityWizardSteps.LinkIdentity}>分配已有</TabsTrigger>
              </TabsList>
            </Tabs>
            <p className="text-sm text-muted">
              {wizardStep === IdentityWizardSteps.LinkIdentity
                ? "复用上级组织中的现有机器身份。"
                : "创建在子组织级别管理的专用机器身份。"}
            </p>
          </div>
        )}
        {wizardStep === IdentityWizardSteps.CreateIdentity && (
          <CreateOrgIdentityForm onClose={() => handleOpenChange(false)} />
        )}
        {wizardStep === IdentityWizardSteps.LinkIdentity && (
          <OrgIdentityLinkForm onClose={() => handleOpenChange(false)} />
        )}
      </SheetContent>
    </Sheet>
  );
};
