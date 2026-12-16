import { useState } from "react";
import { Alert } from "@infisical/cipher/ui/alert";
import { Button } from "@infisical/cipher/ui/button";
import { Checkbox } from "@infisical/cipher/ui/checkbox";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { Stack } from "@infisical/cipher/ui/layout";
import { Text } from "@infisical/cipher/ui/text";

import { OrgMembershipRole } from "@app/helpers/roles";

import { useOrgPermission } from "../../access/permissions";
import { failed, saved } from "../../access/toast";
import { useV4Adapter } from "../../data/adapters";

const DOCS = "https://infisical.com/docs/internals/permissions";

const CHECKS = [
  "I have reviewed project-level privileges and updated them if necessary",
  "I have reviewed organization-level privileges and updated them if necessary",
  "I have checked Terraform configurations and API integrations for compatibility with the new system",
  "I understand that this upgrade is permanent and cannot be reversed"
];

const DocLink = ({ path, children }: { path: string; children: string }) => (
  // v4-check-ignore hand-built-docs-link -- inline links on subject names inside an instructional sentence
  <a href={`${DOCS}/${path}`} target="_blank" rel="noreferrer">
    {children}
  </a>
);

const UpgradePrivilegeSystemDialog = ({
  onOpenChange
}: {
  onOpenChange: (open: boolean) => void;
}) => {
  const upgrade = useV4Adapter("access").useUpgradePrivilegeSystem();
  const { hasOrgRole } = useOrgPermission();
  const [step, setStep] = useState<"info" | "upgrade">("info");
  const [checked, setChecked] = useState<boolean[]>(() => CHECKS.map(() => false));
  const [pending, setPending] = useState(false);
  const isAdmin = hasOrgRole(OrgMembershipRole.Admin);
  const allChecked = checked.every(Boolean);

  const submit = async () => {
    setPending(true);
    try {
      await upgrade.mutateAsync();
      saved("Privilege system upgrade completed");
      onOpenChange(false);
    } catch (error) {
      failed("Failed to upgrade the privilege system", error);
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent pending={pending}>
        <DialogHeader>
          <DialogTitle>特权管理系统升级</DialogTitle>
        </DialogHeader>
        <DialogBody>
          {step === "info" ? (
            <Stack gap={12}>
              <Text>
                <strong>当前系统：</strong> 具有更高特权级别的用户可以修改任何级别低于他们的用户的访问权限，因此像团队负责人这样的特定角色如果没有更广泛的管理权限，就无法管理其团队的访问权限。
              </Text>
              <Text>
                <strong>新系统：</strong> 用户需要显式权限才能修改特定访问级别。升级后，请授予新的“授予特权”权限。在组织级别，该权限位于{" "}
                <DocLink path="organization-permissions#subject%3A-groups">组</DocLink> 和{" "}
                <DocLink path="organization-permissions#subject%3A-identity">身份</DocLink>{" "}
                主体，并在项目级别适用于{" "}
                <DocLink path="project-permissions#subject%3A-member">成员</DocLink>,{" "}
                <DocLink path="project-permissions#subject%3A-groups">组</DocLink> 和{" "}
                <DocLink path="project-permissions#subject%3A-identity">身份</DocLink> 主体。
              </Text>
            </Stack>
          ) : (
            <Stack gap={16}>
              <Alert tone="warn" title="此升级为永久性操作">
                请先完成这些准备工作。
              </Alert>
              <Stack gap={12}>
                {CHECKS.map((label, index) => (
                  <Checkbox
                    key={label}
                    label={label}
                    checked={checked[index]}
                    onChange={(next) =>
                      setChecked((current) =>
                        current.map((value, at) => (at === index ? next : value))
                      )
                    }
                  />
                ))}
              </Stack>
            </Stack>
          )}
        </DialogBody>
        <DialogFooter>
          {step === "info" ? (
            <>
              <Button variant="ghost" onClick={() => onOpenChange(false)}>
                取消
              </Button>
              <Button variant="primary" onClick={() => setStep("upgrade")}>
                继续
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" onClick={() => setStep("info")}>
                返回
              </Button>
              <Button
                variant="primary"
                loading={pending}
                disabledReason={
                  (!isAdmin && "Only organization admins can run this upgrade") ||
                  (!allChecked && "Confirm each statement first") ||
                  undefined
                }
                onClick={submit}
              >
                升级
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export const LegacyPrivilegeBanner = () => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Alert
        tone="info"
        title="您的组织正在使用旧版权限管理"
        actions={
          <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
            升级
          </Button>
        }
      />
      {open && <UpgradePrivilegeSystemDialog onOpenChange={setOpen} />}
    </>
  );
};
