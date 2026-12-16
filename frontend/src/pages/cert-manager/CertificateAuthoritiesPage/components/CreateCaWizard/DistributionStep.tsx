import { Controller, useFieldArray, UseFormReturn } from "react-hook-form";
import { PlusIcon, Trash2Icon } from "lucide-react";

import {
  Badge,
  Button,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  IconButton,
  Input,
  Toggle,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useSubscription } from "@app/context";
import { MAX_INTERNAL_CA_DISTRIBUTION_POINT_URLS } from "@app/hooks/api/ca";
import { CrlValidityDaysField } from "@app/pages/cert-manager/components/CrlValidityDaysField";

import { CaWizardForm } from "./schemas";

type Props = {
  form: UseFormReturn<CaWizardForm>;
};

export const DistributionStep = ({ form }: Props) => {
  const crlUrls = useFieldArray({ control: form.control, name: "crlDistributionPointUrls" });
  const { subscription } = useSubscription();
  // Creating a CA with any custom URL is refused by the plan gate, so the control is disabled
  // up front rather than failing at the end of the wizard.
  const canAddCrlUrls = subscription.caCrl;
  const canUseOcsp = Boolean(subscription.pkiOcsp);

  return (
    <FieldGroup>
      <Controller
        name="isOcspEnabled"
        control={form.control}
        render={({ field: { value, onChange } }) => (
          <Field orientation="horizontal">
            <FieldContent>
              <FieldLabel>
                启用 OCSP
                {!canUseOcsp && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Badge variant="info">企业版</Badge>
                    </TooltipTrigger>
                    <TooltipContent className="max-w-xs">
                      OCSP 在 Infisical 企业版套餐中提供。
                    </TooltipContent>
                  </Tooltip>
                )}
              </FieldLabel>
              <FieldDescription>
                由此 CA 签发的证书包含 OCSP 响应器 URL，该响应器负责应答这些证书的吊销状态查询。
              </FieldDescription>
            </FieldContent>
            <Toggle
              variant="project"
              checked={value}
              onCheckedChange={onChange}
              disabled={!canUseOcsp}
            />
          </Field>
        )}
      />

      <Controller
        name="disableManagedCrlDistributionPointUrl"
        control={form.control}
        render={({ field: { value, onChange } }) => (
          <Field orientation="horizontal">
            <FieldContent>
              <FieldLabel>禁用托管 CRL URL</FieldLabel>
              <FieldDescription>
                启用后，签发的证书中不会嵌入 Infisical 托管的 CRL 端点，仅包含下方的自定义 URL。
              </FieldDescription>
            </FieldContent>
            <Toggle variant="project" checked={value} onCheckedChange={onChange} />
          </Field>
        )}
      />

      <Field>
        <FieldLabel>CRL 分发点</FieldLabel>
        <FieldContent>
          <div className="flex flex-col gap-2">
            {crlUrls.fields.map((entry, index) => (
              <Controller
                key={entry.id}
                control={form.control}
                name={`crlDistributionPointUrls.${index}.value`}
                render={({ field, fieldState: { error } }) => (
                  <div className="flex items-start gap-2">
                    <div className="flex-1">
                      <Input
                        {...field}
                        placeholder="https://crl.example.com/internal-ca.crl"
                        isError={Boolean(error)}
                      />
                      <FieldError errors={[error]} />
                    </div>
                    <IconButton
                      aria-label="移除 URL"
                      variant="outline"
                      onClick={() => crlUrls.remove(index)}
                    >
                      <Trash2Icon className="h-4 w-4" />
                    </IconButton>
                  </div>
                )}
              />
            ))}
            <Button
              variant="outline"
              size="sm"
              className="self-start"
              isDisabled={
                !canAddCrlUrls || crlUrls.fields.length >= MAX_INTERNAL_CA_DISTRIBUTION_POINT_URLS
              }
              onClick={() => crlUrls.append({ value: "" })}
            >
              <PlusIcon className="h-4 w-4" />
              添加 URL
            </Button>
          </div>
          <FieldDescription>
            {canAddCrlUrls
              ? `嵌入在已签发证书中的备用 CRL URL。最多 ${MAX_INTERNAL_CA_DISTRIBUTION_POINT_URLS} 个。`
              : "自定义 CRL 分发点仅适用于 Infisical 企业版方案。"}
          </FieldDescription>
        </FieldContent>
      </Field>

      <CrlValidityDaysField control={form.control} name="crlValidityDays" trigger={form.trigger} />
    </FieldGroup>
  );
};
