import { useState } from "react";
import { Alert } from "@infisical/cipher/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@infisical/cipher/ui/alert-dialog";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Checkbox } from "@infisical/cipher/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Field } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { List, ListRow } from "@infisical/cipher/ui/list";
import { Select } from "@infisical/cipher/ui/select";
import { SettingsCard } from "@infisical/cipher/ui/settings-card";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle
} from "@infisical/cipher/ui/sheet";
import { toast } from "@infisical/cipher/ui/sonner";
import { Fingerprint, KeyRound, Mail, Smartphone, Star } from "lucide-react";

import { MFA_METHOD_LABELS } from "@app/components/mfa/setup/types";
import type { TMfaStepUpChallenge } from "@app/helpers/mfaSession";
import { MfaMethod } from "@app/hooks/api/auth/types";

import { EnrollmentStepUp, TotpVerify } from "../../auth/components/MfaMethodSetup";
import { RecoveryCodesPanel } from "../../auth/components/RecoveryCodes";
import { type PersonalUser, usePersonalSettings } from "../../data/personal/contract";

const lucide = (icon: typeof Mail) => <Icon icon={icon} size={16} strokeWidth={1.7} />;

const dateOnly = (value: Date | string) => new Date(value).toLocaleDateString();

type Codes = { recoveryCodes: string[]; acknowledge: boolean };

const RecoveryCodesDialog = ({ codes, onClose }: { codes: Codes | null; onClose: () => void }) => {
  const [acknowledged, setAcknowledged] = useState(false);
  const locked = Boolean(codes?.acknowledge) && !acknowledged;
  const close = () => {
    setAcknowledged(false);
    onClose();
  };
  return (
    <Dialog open={Boolean(codes)} onOpenChange={(open) => !open && !locked && close()}>
      <DialogContent pending={locked} showCloseButton={!locked}>
        <DialogHeader>
          <DialogTitle>
            {codes?.acknowledge ? "保存您的恢复码" : "恢复码"}
          </DialogTitle>
          <DialogDescription>
            {codes?.acknowledge
              ? "请将它们妥善保存在安全的地方。每个代码仅可使用一次，且仅在此处显示一次。"
              : "请将它们妥善保存在安全的地方。每个代码仅可使用一次。"}
          </DialogDescription>
        </DialogHeader>
        <Stack gap={16}>
          <RecoveryCodesPanel recoveryCodes={codes?.recoveryCodes ?? []} />
          {codes?.acknowledge && (
            <Checkbox
              label="我已将恢复代码保存在安全的地方"
              checked={acknowledged}
              onCheckedChange={(checked) => setAcknowledged(checked === true)}
            />
          )}
        </Stack>
        {codes?.acknowledge && (
          <DialogFooter>
            <Button
              disabledReason={
                acknowledged ? undefined : "Confirm you saved your recovery codes first"
              }
              onClick={close}
            >
              完成
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
};

const PasskeysSheet = ({
  open,
  onOpenChange
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const personal = usePersonalSettings();
  const { data, isPending, error, refetch } = personal.useWebAuthnCredentials();
  const credentials = data?.credentials ?? [];
  const [stepUp, setStepUp] = useState<TMfaStepUpChallenge | null>(null);
  const { registerPasskey, isRegistering } = personal.useRegisterPasskey({
    onStepUpRequired: setStepUp
  });
  const removePasskey = personal.useRemovePasskey();
  const [name, setName] = useState("");
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null);

  const hasSecurityKey =
    Boolean(data?.fipsEnabled) &&
    credentials.some(
      (credential) =>
        !credential.transports?.length ||
        !credential.transports.some(
          (transport) => transport === "internal" || transport === "hybrid"
        )
    );

  let list = (
    <List
      label="通行密钥"
      loading={isPending}
      loadingRows={2}
      empty={<EmptyState size="sm" media="bare" icon="lock" title="尚未注册任何通行密钥" />}
    >
      {credentials.map((credential) => (
        <ListRow
          key={credential.id}
          value={credential.id}
          label={credential.name || "未命名的通行密钥"}
          title={credential.name || "未命名的通行密钥"}
          media={lucide(Fingerprint)}
          description={`已添加 ${dateOnly(credential.createdAt)}${credential.lastUsedAt ? `, last used ${dateOnly(credential.lastUsedAt)}` : ""}`}
          actions={
            <Button
              variant="danger-ghost"
              size="xs"
              icon="trash"
              onClick={() =>
                setRemoving({ id: credential.id, name: credential.name || "Unnamed passkey" })
              }
            >
              移除
            </Button>
          }
        />
      ))}
    </List>
  );
  if (error)
    list = (
      <Alert
        tone="bad"
        title="无法加载通行密钥"
        actions={
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            重试
          </Button>
        }
      />
    );

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={(next) => {
          if (!next) setStepUp(null);
          onOpenChange(next);
        }}
      >
        <SheetContent side="right" size="md">
          <SheetHeader>
            <SheetTitle>管理通行密钥</SheetTitle>
            <SheetDescription>
              通行密钥使用 Face ID、Touch ID、安全密钥或您的设备进行登录。
            </SheetDescription>
          </SheetHeader>
          <SheetBody>
            <Stack gap={16}>
              <form
                onSubmit={async (event) => {
                  event.preventDefault();
                  if (await registerPasskey(name)) setName("");
                }}
              >
                <Inline gap={8} align="end" wrap={false}>
                  <Field label="通行密钥名称" optional className="flex-1">
                    <Input value={name} onChange={(event) => setName(event.target.value)} />
                  </Field>
                  <Button
                    type="submit"
                    variant="accent"
                    icon="plus"
                    loading={isRegistering}
                    disabledReason={stepUp ? "Verify your identity first" : undefined}
                  >
                    添加
                  </Button>
                </Inline>
              </form>
              {stepUp && (
                <EnrollmentStepUp
                  challenge={stepUp}
                  onVerified={() => {
                    setStepUp(null);
                    toast.success("已验证。选择“添加”以注册您的通行密钥。");
                  }}
                />
              )}
              {hasSecurityKey && (
                <Alert tone="warn" title="正在使用硬件安全密钥吗？">
                  此前添加的安全密钥（如 YubiKey）可能使用了在某些实例上会导致双因素认证失败的签名算法。如果使用安全密钥登录失败，请在此处将其移除并重新添加。
                </Alert>
              )}
              {list}
            </Stack>
          </SheetBody>
        </SheetContent>
      </Sheet>
      <AlertDialog open={Boolean(removing)} onOpenChange={(next) => !next && setRemoving(null)}>
        <AlertDialogContent tone="danger" pending={removePasskey.isBusy}>
          <AlertDialogHeader>
            <AlertDialogTitle>移除 {removing?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              它将不再作为双因素认证方式使用。您可以随时重新注册。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={(event) => {
                event.preventDefault();
                if (removing) removePasskey.run(removing.id, () => setRemoving(null));
              }}
            >
              移除通行密钥
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

type Confirm = "enable" | "disable" | "regenerate" | "remove-totp" | null;

export const TwoFactorCard = ({ user }: { user: PersonalUser }) => {
  const personal = usePersonalSettings();
  const totp = personal.useTotpConfiguration();
  const webAuthn = personal.useWebAuthnCredentials();
  const organizations = personal.useOrganizations();
  const server = personal.useServerStatus();
  const enable = personal.useEnableMfa();
  const disable = personal.useDisableMfa();
  const changePreferred = personal.useChangePreferredMfa();
  const recoveryCodes = personal.useRecoveryCodes();
  const removeTotp = personal.useRemoveTotp();
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [codes, setCodes] = useState<Codes | null>(null);
  const [settingUpTotp, setSettingUpTotp] = useState(false);
  const [managingPasskeys, setManagingPasskeys] = useState(false);

  const queries = [totp, webAuthn, organizations, server];
  if (queries.some((query) => query.error))
    return (
      <Alert
        tone="bad"
        title="无法加载双因素认证设置"
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => Promise.all(queries.map((query) => query.refetch()))}
          >
            重试
          </Button>
        }
      >
        请检查您的连接并重试。
      </Alert>
    );

  if (queries.some((query) => query.isPending))
    return <SettingsCard title="双因素认证" loading />;

  const isEnforced = (organizations.data ?? []).some((org) => org.enforceMfa);
  const isEmailAvailable = Boolean(server.data?.emailConfigured);
  const isTotpConfigured = Boolean(totp.data?.isVerified);
  const passkeyCount = webAuthn.data?.credentials.length ?? 0;
  const availableMethods = [
    ...(isEmailAvailable ? [MfaMethod.EMAIL] : []),
    ...(isTotpConfigured ? [MfaMethod.TOTP] : []),
    ...(passkeyCount > 0 ? [MfaMethod.WEBAUTHN] : [])
  ];
  const preferred = user.selectedMfaMethod || MfaMethod.EMAIL;
  const selectedMethod = availableMethods.includes(preferred) ? preferred : availableMethods[0];
  const canEnable = availableMethods.length > 0;

  let description =
    "Set up an authenticator app or passkey to enable two-factor authentication. Email codes are unavailable because SMTP is not configured for this instance.";
  if (user.isMfaEnabled)
    description = isEnforced
      ? "Your organization requires two-factor authentication, so it can't be disabled."
      : "Turning this off keeps your methods, but invalidates your recovery codes.";
  else if (canEnable)
    description = "Require a second factor in addition to your password when you sign in.";

  return (
    <>
      <SettingsCard
        flush
        title={
          <Inline gap={8} wrap={false}>
            双因素认证
            {user.isMfaEnabled ? (
              <Badge tone="ok">已启用</Badge>
            ) : (
              <Badge tone="bad">未启用</Badge>
            )}
          </Inline>
        }
        description={description}
        action={
          user.isMfaEnabled ? (
            <Button
              variant="danger-ghost"
              size="xs"
              disabledReason={
                isEnforced ? "Your organization requires two-factor authentication" : undefined
              }
              onClick={() => setConfirm("disable")}
            >
              禁用 2FA
            </Button>
          ) : (
            <Button
              variant="accent"
              size="xs"
              loading={enable.isBusy}
              disabledReason={
                canEnable ? undefined : "Set up an authenticator app or passkey first"
              }
              onClick={() => setConfirm("enable")}
            >
              启用 2FA
            </Button>
          )
        }
      >
        <List label="双因素方式">
          <ListRow
            value="email"
            label="邮箱"
            title={MFA_METHOD_LABELS[MfaMethod.EMAIL]}
            media={lucide(Mail)}
            badge={
              isEmailAvailable ? (
                <Badge tone="ok">已配置</Badge>
              ) : (
                <Badge tone="soft">不可用</Badge>
              )
            }
            description={
              isEmailAvailable
                ? "发送至您账户邮箱的一次性验证码。"
                : "不可用，因为此实例尚未配置 SMTP。"
            }
          />
          <ListRow
            value="totp"
            label="验证器应用"
            title={MFA_METHOD_LABELS[MfaMethod.TOTP]}
            media={lucide(Smartphone)}
            badge={
              isTotpConfigured ? (
                <Badge tone="ok">已配置</Badge>
              ) : (
                <Badge tone="soft">无</Badge>
              )
            }
            description="来自 TOTP 身份验证器应用的一次性验证码。"
            actions={
              isTotpConfigured ? (
                <Button variant="outline" size="xs" onClick={() => setConfirm("remove-totp")}>
                  移除
                </Button>
              ) : (
                <Button variant="outline" size="xs" onClick={() => setSettingUpTotp(true)}>
                  设置
                </Button>
              )
            }
          />
          <ListRow
            value="passkeys"
            label="通行密钥"
            title="通行密钥"
            media={lucide(Fingerprint)}
            badge={
              passkeyCount > 0 ? (
                <Badge tone="ok">{passkeyCount} 已注册</Badge>
              ) : (
                <Badge tone="soft">无</Badge>
              )
            }
            description="Face ID、Touch ID、安全密钥或您的设备。"
            actions={
              <Button variant="outline" size="xs" onClick={() => setManagingPasskeys(true)}>
                管理
              </Button>
            }
          />
          {user.isMfaEnabled && (
            <ListRow
              value="recovery-codes"
              label="恢复码"
              title="恢复码"
              media={lucide(KeyRound)}
              description="当您无法使用其他登录方式时用于登录。每个代码仅可使用一次。"
              actions={
                <Inline gap={8} wrap={false}>
                  <Button
                    variant="outline"
                    size="xs"
                    icon="eye"
                    disabledReason={
                      recoveryCodes.isBusy ? "Wait for the recovery codes to load" : undefined
                    }
                    onClick={() =>
                      recoveryCodes.run("view", (recovery) =>
                        setCodes({ recoveryCodes: recovery, acknowledge: false })
                      )
                    }
                  >
                    查看
                  </Button>
                  <Button
                    variant="outline"
                    size="xs"
                    icon="sync"
                    disabledReason={
                      recoveryCodes.isBusy ? "Wait for the recovery codes to load" : undefined
                    }
                    onClick={() => setConfirm("regenerate")}
                  >
                    重新生成
                  </Button>
                </Inline>
              }
            />
          )}
          <ListRow
            value="preferred"
            label="首选方式"
            title="首选方式"
            media={lucide(Star)}
            description="登录时优先使用。"
            actions={
              <Select
                aria-label="首选 2FA 方式"
                size="sm"
                placeholder="选择方法"
                disabled={changePreferred.isBusy || availableMethods.length === 0}
                options={availableMethods.map((method) => ({
                  value: method,
                  label: MFA_METHOD_LABELS[method]
                }))}
                value={selectedMethod}
                onChange={(method: string) => changePreferred.run(method as MfaMethod)}
              />
            }
          />
        </List>
      </SettingsCard>

      <AlertDialog open={confirm === "enable"} onOpenChange={(open) => !open && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确定要启用双因素认证吗？</AlertDialogTitle>
            <AlertDialogDescription>
              {selectedMethod && MFA_METHOD_LABELS[selectedMethod]} 将成为您的首选方式。随后系统将显示一组恢复代码供您保存。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setConfirm(null);
                if (selectedMethod)
                  enable.run(selectedMethod, (recovery) =>
                    setCodes({ recoveryCodes: recovery, acknowledge: true })
                  );
              }}
            >
              启用
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirm === "disable"} onOpenChange={(open) => !open && setConfirm(null)}>
        <AlertDialogContent tone="danger" pending={disable.isBusy}>
          <AlertDialogHeader>
            <AlertDialogTitle>禁用双重身份验证？</AlertDialogTitle>
            <AlertDialogDescription>
              您将先通过 MFA 验证。之后，登录时将不再要求二次验证。您的验证方式会保留，但恢复代码将失效。重新启用时将生成一组新的恢复代码。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={(event) => {
                event.preventDefault();
                disable.run(() => setConfirm(null));
              }}
            >
              禁用 2FA
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={confirm === "regenerate"}
        onOpenChange={(open) => !open && setConfirm(null)}
      >
        <AlertDialogContent tone="danger">
          <AlertDialogHeader>
            <AlertDialogTitle>重新生成恢复码？</AlertDialogTitle>
            <AlertDialogDescription>
              这将生成一组新代码，并立即使所有现有代码失效。您需要先通过 MFA 验证。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                setConfirm(null);
                recoveryCodes.run("regenerate", (recovery) =>
                  setCodes({ recoveryCodes: recovery, acknowledge: true })
                );
              }}
            >
              重新生成
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={confirm === "remove-totp"}
        onOpenChange={(open) => !open && setConfirm(null)}
      >
        <AlertDialogContent tone="danger" pending={removeTotp.isBusy}>
          <AlertDialogHeader>
            <AlertDialogTitle>移除身份验证器应用？</AlertDialogTitle>
            <AlertDialogDescription>
              您需要重新设置才能将其用作第二因素。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={(event) => {
                event.preventDefault();
                removeTotp.run(() => setConfirm(null));
              }}
            >
              移除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={settingUpTotp} onOpenChange={setSettingUpTotp}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>设置 {MFA_METHOD_LABELS[MfaMethod.TOTP].toLowerCase()}</DialogTitle>
          </DialogHeader>
          {settingUpTotp && (
            <TotpVerify api={personal} onVerified={() => setSettingUpTotp(false)} />
          )}
        </DialogContent>
      </Dialog>

      <PasskeysSheet open={managingPasskeys} onOpenChange={setManagingPasskeys} />
      <RecoveryCodesDialog codes={codes} onClose={() => setCodes(null)} />
    </>
  );
};
