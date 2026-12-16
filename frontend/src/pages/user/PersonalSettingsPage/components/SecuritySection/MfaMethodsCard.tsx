import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { LucideIcon } from "lucide-react";

import { MFA_METHOD_ICONS, MFA_METHOD_LABELS } from "@app/components/mfa/setup";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Badge,
  Button
} from "@app/components/v3";
import { userKeys } from "@app/hooks/api";
import { MfaMethod } from "@app/hooks/api/auth/types";
import { useFetchServerStatus } from "@app/hooks/api/serverDetails";
import { useGetUserTotpConfiguration } from "@app/hooks/api/users";
import { useGetWebAuthnCredentials } from "@app/hooks/api/webauthn";

import { MethodSetupDialog } from "./MethodSetupDialog";
import { PasskeyManagerDialog } from "./PasskeyManagerDialog";
import { useRemoveTotp } from "./useRemoveTotp";

type MethodRowProps = {
  icon: LucideIcon;
  title: string;
  description: string;
  badge: React.ReactNode;
  action: React.ReactNode;
};

const MethodRow = ({ icon: Icon, title, description, badge, action }: MethodRowProps) => (
  <div className="grid grid-cols-[1.5rem_minmax(0,1fr)] items-start gap-x-3 gap-y-0.5 py-3 sm:grid-cols-[1.5rem_minmax(0,1fr)_auto]">
    <Icon className="row-span-2 row-start-1 size-6 text-muted" />
    <div className="col-start-2 row-start-1 flex min-w-0 items-center gap-2">
      <p className="text-sm text-foreground">{title}</p>
      {badge}
    </div>
    <p className="col-start-2 row-start-2 text-sm text-muted">{description}</p>
    <div className="col-start-2 row-start-3 justify-self-end sm:col-start-3 sm:row-span-2 sm:row-start-1 sm:self-center">
      {action}
    </div>
  </div>
);

export const MfaMethodsCard = () => {
  const queryClient = useQueryClient();
  const { data: totpConfiguration } = useGetUserTotpConfiguration();
  const { data: webAuthnData } = useGetWebAuthnCredentials();
  const webAuthnCredentials = webAuthnData?.credentials ?? [];
  const { data: serverDetails } = useFetchServerStatus();
  const { removeTotp, isBusy: isRemovingTotp } = useRemoveTotp();

  const isEmailMfaAvailable = Boolean(serverDetails?.emailConfigured);

  const [setupMethod, setSetupMethod] = useState<MfaMethod | null>(null);
  const [isPasskeyManagerOpen, setIsPasskeyManagerOpen] = useState(false);
  const [isRemoveTotpOpen, setIsRemoveTotpOpen] = useState(false);

  const isTotpConfigured = Boolean(totpConfiguration?.isVerified);
  const passkeyCount = webAuthnCredentials.length;

  // Removing weakens a login second factor, so it goes through the step-up MFA
  // challenge; the dialog stays open until the challenge completes and the removal
  // succeeds.
  const handleRemoveTotp = () => removeTotp(() => setIsRemoveTotpOpen(false));

  return (
    <section aria-label="双因素认证方式">
      <div className="divide-y divide-border">
        <MethodRow
          icon={MFA_METHOD_ICONS[MfaMethod.EMAIL]}
          title={MFA_METHOD_LABELS[MfaMethod.EMAIL]}
          description={
            isEmailMfaAvailable
              ? "通过您的账户电子邮件地址接收一次性验证码以完成登录。"
              : "不可用，因为此实例尚未配置 SMTP。请改用身份验证器应用或通行密钥。"
          }
          badge={
            isEmailMfaAvailable ? (
              <Badge variant="success">已配置</Badge>
            ) : (
              <Badge variant="neutral">不可用</Badge>
            )
          }
          action={null}
        />

        <MethodRow
          icon={MFA_METHOD_ICONS[MfaMethod.TOTP]}
          title={MFA_METHOD_LABELS[MfaMethod.TOTP]}
          description="使用 TOTP 身份验证器应用，在登录提示时获取一次性验证码。"
          badge={
            isTotpConfigured ? (
              <Badge variant="success">已配置</Badge>
            ) : (
              <Badge variant="neutral">无</Badge>
            )
          }
          action={
            isTotpConfigured ? (
              <Button variant="outline" size="sm" onClick={() => setIsRemoveTotpOpen(true)}>
                移除
              </Button>
            ) : (
              <Button variant="outline" size="sm" onClick={() => setSetupMethod(MfaMethod.TOTP)}>
                设置
              </Button>
            )
          }
        />

        <MethodRow
          icon={MFA_METHOD_ICONS[MfaMethod.WEBAUTHN]}
          title="通行密钥"
          description="通行密钥使用 Face ID、Touch ID、安全密钥或您的设备进行登录。"
          badge={
            passkeyCount > 0 ? (
              <Badge variant="success">{`${passkeyCount} 已注册`}</Badge>
            ) : (
              <Badge variant="neutral">无</Badge>
            )
          }
          action={
            <Button variant="outline" size="sm" onClick={() => setIsPasskeyManagerOpen(true)}>
              管理
            </Button>
          }
        />
      </div>

      <MethodSetupDialog
        method={setupMethod}
        onOpenChange={(isOpen) => !isOpen && setSetupMethod(null)}
        onCompleted={() => queryClient.invalidateQueries({ queryKey: userKeys.totpConfiguration })}
      />

      <PasskeyManagerDialog isOpen={isPasskeyManagerOpen} onOpenChange={setIsPasskeyManagerOpen} />

      <AlertDialog
        open={isRemoveTotpOpen}
        onOpenChange={(open) => !isRemovingTotp && setIsRemoveTotpOpen(open)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>移除身份验证器应用？</AlertDialogTitle>
            <AlertDialogDescription>
              您需要重新设置才能将其用作第二因素。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel isDisabled={isRemovingTotp}>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="danger"
              isPending={isRemovingTotp}
              onClick={(event) => {
                event.preventDefault();
                handleRemoveTotp();
              }}
            >
              移除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
};
