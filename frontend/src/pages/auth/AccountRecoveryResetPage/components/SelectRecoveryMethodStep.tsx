import { ChevronRight, Info, KeyRound } from "lucide-react";
import { twMerge } from "tailwind-merge";

export enum RecoveryMethod {
  ChangePassword = "change-password",
  DomainOrSSOChange = "domain-or-sso-change"
}

type Props = {
  email: string;
  onSelect: (method: RecoveryMethod) => void;
  hasEmailAuthEnabled?: boolean;
};

export const SelectRecoveryMethodStep = ({ email, onSelect, hasEmailAuthEnabled }: Props) => {
  const recoveryMethods = [
    {
      method: RecoveryMethod.ChangePassword,
      label: "更改您的密码",
      description: "如果您忘记了密码或出于安全考虑希望更新密码，请重置密码。",
      info: "Use this if you normally sign in with email and password",
      onSelect: () => onSelect(RecoveryMethod.ChangePassword),
      isDisabled: !hasEmailAuthEnabled,
      disabledReason: "You need to have email sign-in enabled to use this recovery method."
    },
    {
      method: RecoveryMethod.DomainOrSSOChange,
      label: "域名或 SSO 更改",
      description:
        "因公司域名变更而无法访问 Google/SSO 账户？启用邮箱登录以恢复访问。",
      info: "Use this if you only signed in with Google and can no longer access that Google account",
      onSelect: () => onSelect(RecoveryMethod.DomainOrSSOChange),
      isDisabled: hasEmailAuthEnabled,
      disabledReason: "You already have email sign-in enabled."
    }
  ];

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col items-center justify-center">
      <h1 className="mb-2 bg-gradient-to-b from-foreground-inverse to-foreground-soft bg-clip-text text-center text-2xl font-normal text-transparent">
        账户恢复
      </h1>
      <p className="mb-4 text-center text-sm text-label-cool">
        已成功验证邮箱：{" "}
        <span className="font-medium text-foreground-inverse">{email}</span>
      </p>
      <p className="mb-8 text-center text-sm text-muted-cool-secondary">
        选择您希望如何恢复账户访问权限
      </p>
      <div className="flex w-full flex-col gap-4">
        {recoveryMethods.map((recoveryMethod) => (
          <button
            key={recoveryMethod.method}
            type="button"
            onClick={recoveryMethod.onSelect}
            disabled={recoveryMethod.isDisabled}
            className={twMerge(
              "group w-full rounded-lg border border-border-control bg-surface-raised p-4 text-left transition-colors hover:border-border-strong hover:bg-surface-hover",
              recoveryMethod.isDisabled && "cursor-not-allowed"
            )}
          >
            <div
              className={twMerge(
                "flex items-start gap-4",
                recoveryMethod.isDisabled && "opacity-50"
              )}
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-surface-hover group-hover:bg-surface-active">
                <KeyRound className="text-lg text-label" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-foreground-cool">{recoveryMethod.label}</span>
                </div>
                <p className="mt-1 text-sm text-muted-cool">{recoveryMethod.description}</p>
                <p className="mt-2 text-xs text-muted-cool-secondary">{recoveryMethod.info}</p>
              </div>
              <ChevronRight className="mt-3 text-muted-cool-secondary transition-transform group-hover:translate-x-1" />
            </div>
            {recoveryMethod.isDisabled && recoveryMethod.disabledReason && (
              <div className="mt-4 flex items-start gap-2 rounded-md bg-muted p-3">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-background" />
                <p className="text-xs text-background">{recoveryMethod.disabledReason}</p>
              </div>
            )}
          </button>
        ))}
      </div>
      <div className="mt-6 w-full rounded-lg border border-border-control bg-surface-raised/50 p-4">
        <p className="font-medium text-label-cool">不确定该选哪一个？</p>
        <p className="mt-2 text-sm text-muted-cool-secondary">
          如果贵公司更改了邮箱域名（例如，从 @oldcompany.com 改为 @newcompany.com）且您使用了 Google 登录，请选择{" "}
          <span className="font-medium text-label-cool">“域名或 SSO 变更”</span>。这将允许您设置密码，以便使用新邮箱登录。
        </p>
      </div>
    </div>
  );
};
