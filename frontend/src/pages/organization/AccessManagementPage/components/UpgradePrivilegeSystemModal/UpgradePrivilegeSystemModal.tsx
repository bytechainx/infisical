import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldContent,
  FieldGroup,
  FieldLabel,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useOrgPermission } from "@app/context";
import { OrgMembershipRole } from "@app/helpers/roles";
import { useScopeVariant } from "@app/hooks";
import { useUpgradePrivilegeSystem } from "@app/hooks/api";

const formSchema = z.object({
  isProjectPrivilegesUpdated: z.literal(true),
  isOrgPrivilegesUpdated: z.literal(true),
  isInfrastructureUpdated: z.literal(true),
  acknowledgesPermanentChange: z.literal(true)
});

type Props = {
  isOpen?: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

export const UpgradePrivilegeSystemModal = ({ isOpen, onOpenChange }: Props) => {
  const { hasOrgRole } = useOrgPermission();
  const [step, setStep] = useState<"info" | "upgrade">("info");
  const scopeVariant = useScopeVariant();

  const {
    handleSubmit,
    control,
    watch,
    formState: { isSubmitting }
  } = useForm({ resolver: zodResolver(formSchema) });
  const { mutateAsync: upgradePrivilegeSystem } = useUpgradePrivilegeSystem();

  const isProjectPrivilegesUpdated = watch("isProjectPrivilegesUpdated");
  const isOrgPrivilegesUpdated = watch("isOrgPrivilegesUpdated");
  const isInfrastructureUpdated = watch("isInfrastructureUpdated");
  const acknowledgesPermanentChange = watch("acknowledgesPermanentChange");
  const isAllChecksCompleted =
    isProjectPrivilegesUpdated &&
    isOrgPrivilegesUpdated &&
    isInfrastructureUpdated &&
    acknowledgesPermanentChange;

  const handlePrivilegeSystemUpgrade = async () => {
    await upgradePrivilegeSystem();

    createNotification({
      text: "权限系统升级已完成",
      type: "success"
    });

    onOpenChange(false);
  };

  const handleClose = () => {
    onOpenChange(false);
    setStep("info");
  };

  const isAdmin = hasOrgRole(OrgMembershipRole.Admin);

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent isPending={isSubmitting}>
        <DialogHeader>
          <DialogTitle>特权管理系统升级</DialogTitle>
        </DialogHeader>
        {step === "info" ? (
          <div>
            <p className="mb-4 text-sm text-label">
              我们开发了改进的权限管理系统，增强了组织内访问控制的工作方式。
            </p>

            <div className="mb-4 rounded-lg border border-border-control bg-surface-raised p-4">
              <div className="mb-3">
                <div className="mb-3">
                  <p className="mb-3 text-sm text-label">
                    <strong>当前系统： </strong>
                    权限级别较高的用户可以修改其下级人员的访问权限。这种僵化的层级结构难以实施精细的访问控制策略，当专业角色（如团队负责人）需要管理团队访问权限而又不应获得更广泛的管理权限时，往往迫使您过度授予权限或设计复杂的变通方案。
                  </p>
                  <p className="text-sm text-label">
                    <strong>新系统：</strong> 用户需要明确权限才能修改特定访问级别，从而提供精准控制。升级后，您需要授予新的“Grant Privileges”权限。在组织级别，此权限适用于{" "}
                    <a
                      href="https://infisical.com/docs/internals/permissions/organization-permissions#subject%3A-groups"
                      target="_blank"
                      rel="noreferrer"
                      className="underline hover:text-foreground-soft hover:decoration-project"
                    >
                      组
                    </a>{" "}
                    和{" "}
                    <a
                      href="https://infisical.com/docs/internals/permissions/organization-permissions#subject%3A-identity"
                      target="_blank"
                      rel="noreferrer"
                      className="underline hover:text-foreground-soft hover:decoration-project"
                    >
                      身份
                    </a>{" "}
                    主体，而在项目级别，此功能适用于{" "}
                    <a
                      href="https://infisical.com/docs/internals/permissions/project-permissions#subject%3A-member"
                      target="_blank"
                      rel="noreferrer"
                      className="underline hover:text-foreground-soft hover:decoration-project"
                    >
                      成员，
                    </a>{" "}
                    <a
                      href="https://infisical.com/docs/internals/permissions/project-permissions#subject%3A-groups"
                      target="_blank"
                      rel="noreferrer"
                      className="underline hover:text-foreground-soft hover:decoration-project"
                    >
                      用户组，
                    </a>{" "}
                    和{" "}
                    <a
                      href="https://infisical.com/docs/internals/permissions/project-permissions#subject%3A-identity"
                      target="_blank"
                      rel="noreferrer"
                      className="underline hover:text-foreground-soft hover:decoration-project"
                    >
                      身份
                    </a>{" "}
                    主体。
                  </p>
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button onClick={() => setStep("upgrade")} variant={scopeVariant}>
                继续
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={handleSubmit(handlePrivilegeSystemUpgrade)}>
            <p className="mb-4 text-sm text-label">
              您现有的访问控制工作流将继续正常运行。但涉及修改特权或权限的操作现在将使用新的基于权限的系统，要求用户必须拥有修改指定资源的明确权限。
            </p>

            <p className="mb-4 text-sm text-label">
              此升级将影响组织和项目中的更新角色、管理用户组成员身份以及修改权限等操作。
            </p>

            <div className="mb-4 rounded-lg border border-border-control bg-surface-raised p-4">
              <p className="mb-4 text-sm text-label">
                升级后，您的组织 <span className="font-bold">无法</span> 回退到旧版权限系统。继续前请确保已完成所有准备工作。
              </p>

              <div className="mb-4">
                <p className="mb-3 text-sm font-medium">所需准备清单：</p>

                <FieldGroup>
                  <Controller
                    control={control}
                    name="isProjectPrivilegesUpdated"
                    defaultValue={false}
                    render={({ field: { onBlur, value, onChange }, fieldState: { error } }) => (
                      <Field orientation="horizontal" data-invalid={Boolean(error)}>
                        <Checkbox
                          id="is-project-privileges-updated"
                          variant={scopeVariant}
                          isChecked={value}
                          onCheckedChange={(checked) => onChange(checked === true)}
                          onBlur={onBlur}
                          isError={Boolean(error)}
                        />
                        <FieldContent>
                          <FieldLabel
                            htmlFor="is-project-privileges-updated"
                            className="cursor-pointer"
                            size="sm"
                          >
                            我已审查项目级权限，并在必要时进行了更新
                          </FieldLabel>
                        </FieldContent>
                      </Field>
                    )}
                  />
                  <Controller
                    control={control}
                    name="isOrgPrivilegesUpdated"
                    defaultValue={false}
                    render={({ field: { onBlur, value, onChange }, fieldState: { error } }) => (
                      <Field orientation="horizontal" data-invalid={Boolean(error)}>
                        <Checkbox
                          id="is-org-privileges-updated"
                          variant={scopeVariant}
                          isChecked={value}
                          onCheckedChange={(checked) => onChange(checked === true)}
                          onBlur={onBlur}
                          isError={Boolean(error)}
                        />
                        <FieldContent>
                          <FieldLabel
                            htmlFor="is-org-privileges-updated"
                            className="cursor-pointer"
                            size="sm"
                          >
                            我已审查组织级权限，并在必要时进行了更新
                          </FieldLabel>
                        </FieldContent>
                      </Field>
                    )}
                  />
                  <Controller
                    control={control}
                    name="isInfrastructureUpdated"
                    defaultValue={false}
                    render={({ field: { onBlur, value, onChange }, fieldState: { error } }) => (
                      <Field orientation="horizontal" data-invalid={Boolean(error)}>
                        <Checkbox
                          id="is-infrastructure-updated"
                          variant={scopeVariant}
                          isChecked={value}
                          onCheckedChange={(checked) => onChange(checked === true)}
                          onBlur={onBlur}
                          isError={Boolean(error)}
                        />
                        <FieldContent>
                          <FieldLabel
                            htmlFor="is-infrastructure-updated"
                            className="cursor-pointer"
                            size="sm"
                          >
                            我已检查 Terraform 配置和 API 集成与新系统的兼容性
                          </FieldLabel>
                        </FieldContent>
                      </Field>
                    )}
                  />
                  <Controller
                    control={control}
                    name="acknowledgesPermanentChange"
                    defaultValue={false}
                    render={({ field: { onBlur, value, onChange }, fieldState: { error } }) => (
                      <Field orientation="horizontal" data-invalid={Boolean(error)}>
                        <Checkbox
                          id="acknowledges-permanent-change"
                          variant={scopeVariant}
                          isChecked={value}
                          onCheckedChange={(checked) => onChange(checked === true)}
                          onBlur={onBlur}
                          isError={Boolean(error)}
                        />
                        <FieldContent>
                          <FieldLabel
                            htmlFor="acknowledges-permanent-change"
                            className="cursor-pointer"
                            size="sm"
                          >
                            我理解此升级为永久性操作且不可逆转
                          </FieldLabel>
                        </FieldContent>
                      </Field>
                    )}
                  />
                </FieldGroup>
              </div>
            </div>
            <DialogFooter>
              <Button variant="ghost" isDisabled={isSubmitting} onClick={() => setStep("info")}>
                取消
              </Button>
              {isAdmin ? (
                <Button
                  type="submit"
                  variant={scopeVariant}
                  isDisabled={!isAllChecksCompleted}
                  isPending={isSubmitting}
                >
                  升级
                </Button>
              ) : (
                <Tooltip hoverable delayDuration={50}>
                  <TooltipTrigger asChild>
                    <div>
                      <Button type="submit" variant={scopeVariant} isDisabled>
                        升级
                      </Button>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent>
                    您不是组织管理员，无法执行此升级。
                  </TooltipContent>
                </Tooltip>
              )}
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};
