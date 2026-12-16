import { useCallback } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { InfoIcon } from "lucide-react";
import { z } from "zod";

import { InstanceHsmUpgradeIntent, UpgradeGate } from "@app/components/license/UpgradeGate";
import { createNotification } from "@app/components/notifications";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Field,
  FieldError,
  FieldLabel,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useServerConfig, useSubscription } from "@app/context";
import { usePopUp } from "@app/hooks";
import {
  useGetServerRootKmsEncryptionDetails,
  useUpdateServerEncryptionStrategy
} from "@app/hooks/api";
import { RootKeyEncryptionStrategy } from "@app/hooks/api/admin/types";

const formSchema = z.object({
  encryptionStrategy: z.nativeEnum(RootKeyEncryptionStrategy)
});

const strategies: Record<RootKeyEncryptionStrategy, string> = {
  [RootKeyEncryptionStrategy.Software]: "Software-based Encryption",
  [RootKeyEncryptionStrategy.HSM]: "Hardware Security Module (HSM)"
};

type TForm = z.infer<typeof formSchema>;

export const EncryptionPageForm = () => {
  const { data: rootKmsDetails } = useGetServerRootKmsEncryptionDetails();

  const { mutateAsync: updateEncryptionStrategy } = useUpdateServerEncryptionStrategy();
  const { config } = useServerConfig();
  const { subscription } = useSubscription();

  const { popUp, handlePopUpOpen, handlePopUpToggle } = usePopUp(["upgradePlan"] as const);

  const {
    control,
    handleSubmit,
    formState: { isSubmitting, isDirty }
  } = useForm<TForm>({
    resolver: zodResolver(formSchema),
    values: {
      encryptionStrategy:
        rootKmsDetails?.strategies?.find((s) => s.enabled)?.strategy ??
        RootKeyEncryptionStrategy.Software
    }
  });

  const onSubmit = useCallback(async (formData: TForm) => {
    if (!subscription) return;

    if (!subscription.hsm) {
      handlePopUpOpen("upgradePlan");
      return;
    }

    await updateEncryptionStrategy(formData.encryptionStrategy);

    createNotification({
      type: "success",
      text: "加密策略更新成功"
    });
  }, []);

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>KMS 加密策略</CardTitle>
          <CardDescription>
            选择要用于 KMS 根密钥的加密策略类型。Enterprise 套餐支持 HSM。
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)}>
            {!!rootKmsDetails && (
              <Controller
                control={control}
                name="encryptionStrategy"
                render={({ field: { onChange, value }, fieldState: { error } }) => (
                  <Field className="max-w-sm">
                    <FieldLabel htmlFor="server-encryption-strategy">
                      加密策略
                    </FieldLabel>
                    <Select value={value} onValueChange={onChange}>
                      <SelectTrigger
                        id="server-encryption-strategy"
                        isError={Boolean(error)}
                        className="w-full"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {rootKmsDetails.strategies?.map((strategy) => (
                          <SelectItem key={strategy.strategy} value={strategy.strategy}>
                            {strategies[strategy.strategy]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FieldError>{error?.message}</FieldError>
                  </Field>
                )}
              />
            )}

            <div className="mt-6 flex w-full items-center justify-between">
              <Button
                variant="neutral"
                type="submit"
                isPending={isSubmitting}
                isDisabled={!isDirty}
              >
                保存
              </Button>

              {config.fipsEnabled && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Badge variant="info">
                      已启用 FIPS 模式
                      <InfoIcon />
                    </Badge>
                  </TooltipTrigger>
                  <TooltipContent>
                    已启用 FIPS 模式。FIPS 边界内的加密操作均已验证符合 FIPS 标准。
                  </TooltipContent>
                </Tooltip>
              )}
            </div>
          </form>
        </CardContent>
      </Card>
      <UpgradeGate
        intent={InstanceHsmUpgradeIntent}
        paywallKey="admin.encryption-page"
        isOpen={popUp.upgradePlan.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("upgradePlan", isOpen)}
      />
    </>
  );
};
