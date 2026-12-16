import { Control, Controller, FieldValues, Path, UseFormTrigger } from "react-hook-form";
import { z } from "zod";

import {
  CertificateRevocationListsUpgradeIntent,
  useUpgradeGate
} from "@app/components/license/UpgradeGate";
import {
  Badge,
  Button,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useSubscription } from "@app/context";
import {
  DEFAULT_CRL_VALIDITY_DAYS,
  MAX_CRL_VALIDITY_DAYS,
  MIN_CRL_VALIDITY_DAYS
} from "@app/hooks/api/ca";

export const crlValidityDaysSchema = z.coerce
  .number()
  .int("必须为整天数")
  .min(MIN_CRL_VALIDITY_DAYS, `必须至少为 ${MIN_CRL_VALIDITY_DAYS} 天`)
  .max(MAX_CRL_VALIDITY_DAYS, `必须不超过 ${MAX_CRL_VALIDITY_DAYS} 天`);

type Props<T extends FieldValues> = {
  control: Control<T>;
  name: Path<T>;
  trigger: UseFormTrigger<T>;
  isCaExpired?: boolean;
};

export const CrlValidityDaysField = <T extends FieldValues>({
  control,
  name,
  trigger,
  isCaExpired
}: Props<T>) => {
  const { subscription } = useSubscription();
  const { openUpgradeGate, upgradeGate } = useUpgradeGate();
  const isPlanLocked = !subscription.caCrl;

  const handleLockedClick = () => {
    if (!isPlanLocked) return;
    openUpgradeGate({
      intent: {
        ...CertificateRevocationListsUpgradeIntent,
        upgradeLabel: "Unlock CRL Validity",
        title: "设置 CRL 有效期",
        description:
          "Enterprise 套餐包含自定义 CRL 有效期功能。请查看套餐以继续。"
      },
      paywallKey: "cert-manager.ca-crl-validity"
    });
  };

  return (
    <>
      <Controller
        control={control}
        name={name}
        render={({ field, fieldState: { error } }) => {
          const handleValueChange = (value: string | number) => {
            field.onChange(value);
            if (error) trigger(name);
          };

          return (
            <Field>
              <FieldLabel htmlFor="crl-validity-days">
                CRL 有效期（天）
                {isPlanLocked && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Badge variant="info">企业版</Badge>
                    </TooltipTrigger>
                    <TooltipContent className="max-w-xs">
                      自定义 CRL 有效期仅适用于 Infisical 企业版方案。
                    </TooltipContent>
                  </Tooltip>
                )}
              </FieldLabel>
              <FieldContent>
                <div className="flex items-center gap-2">
                  <Input
                    {...field}
                    onChange={(event) => handleValueChange(event.target.value)}
                    onClick={handleLockedClick}
                    onKeyDown={(event) => {
                      const isEditKey =
                        event.key.length === 1 ||
                        event.key === "Enter" ||
                        event.key === "Backspace";
                      if (isEditKey && !event.metaKey && !event.ctrlKey) handleLockedClick();
                    }}
                    id="crl-validity-days"
                    type="number"
                    readOnly={isPlanLocked}
                    disabled={isCaExpired}
                    isError={Boolean(error)}
                  />
                  {isPlanLocked &&
                    !isCaExpired &&
                    Number(field.value) !== DEFAULT_CRL_VALIDITY_DAYS && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => handleValueChange(DEFAULT_CRL_VALIDITY_DAYS)}
                      >
                        重置为 {DEFAULT_CRL_VALIDITY_DAYS} 天
                      </Button>
                    )}
                </div>
                <FieldDescription>
                  {isCaExpired
                    ? "此 CA 已过期。请续期以更改 CRL 有效期。"
                    : `每个 CRL 的有效期，范围为 ${MIN_CRL_VALIDITY_DAYS} 至 ${MAX_CRL_VALIDITY_DAYS} 天。CRL 会在过期前自动重新生成。`}
                </FieldDescription>
                <FieldError errors={[error]} />
              </FieldContent>
            </Field>
          );
        }}
      />
      {upgradeGate}
    </>
  );
};
