import { useId } from "react";
import { Controller, useFormContext } from "react-hook-form";
import { ArrowRightIcon, InfoIcon, KeyIcon, LockIcon } from "lucide-react";

import {
  Alert,
  AlertDescription,
  Badge,
  Field,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
  IconButton,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { HONEY_TOKEN_DEFAULT_SECRET_NAMES } from "@app/helpers/honeyTokens";
import { HoneyTokenType } from "@app/hooks/api/honeyTokens/enums";

import { THoneyTokenForm } from "../schemas";

export const AwsHoneyTokenMappingFields = () => {
  const fieldIdPrefix = useId();
  const {
    control,
    formState: { errors }
  } = useFormContext<THoneyTokenForm & { type: HoneyTokenType.AWS }>();

  const mappingError = errors.secretsMapping?.message;

  const defaults = HONEY_TOKEN_DEFAULT_SECRET_NAMES[HoneyTokenType.AWS];

  const items = [
    {
      id: "access-key-id",
      name: "Access Key ID",
      icon: <KeyIcon />,
      fieldName: "secretsMapping.accessKeyId" as const,
      placeholder: defaults.accessKeyId
    },
    {
      id: "secret-access-key",
      name: "Secret Access Key",
      icon: <LockIcon />,
      fieldName: "secretsMapping.secretAccessKey" as const,
      placeholder: defaults.secretAccessKey
    }
  ];

  return (
    <FieldSet className="@container">
      <FieldLegend className="sr-only">蜜罐令牌密钥映射</FieldLegend>
      <div className="grid min-w-0 grid-cols-1 gap-x-4 gap-y-2 @lg:grid-cols-[minmax(10rem,auto)_1.25rem_minmax(0,1fr)] @lg:gap-y-1">
        <span className="hidden items-center text-xs font-medium text-accent @lg:flex">
          诱饵凭据
        </span>
        <span className="hidden @lg:block" />
        <div className="hidden items-center gap-1 @lg:flex">
          <span className="text-xs font-medium text-accent">密钥名称</span>
          <Tooltip>
            <TooltipTrigger asChild>
              <IconButton variant="ghost-muted" size="xs" aria-label="关于密钥名称">
                <InfoIcon />
              </IconButton>
            </TooltipTrigger>
            <TooltipContent className="max-w-sm">
              诱饵凭证将在您的项目中映射到的密钥名称。
            </TooltipContent>
          </Tooltip>
        </div>
        {items.map(({ id, name, icon, fieldName, placeholder }) => (
          <Controller
            key={fieldName}
            render={({ field, fieldState: { error } }) => {
              const inputId = `${fieldIdPrefix}-${id}`;
              const errorId = `${inputId}-error`;

              return (
                <>
                  <Badge variant="neutral" isFullWidth className="h-9 text-xs">
                    {icon}
                    {name}
                  </Badge>
                  <div className="flex h-5 items-center justify-center @lg:h-9">
                    <ArrowRightIcon className="size-5 rotate-90 text-accent @lg:rotate-0" />
                  </div>
                  <Field data-invalid={Boolean(error)}>
                    <FieldLabel htmlFor={inputId} className="@lg:sr-only">
                      密钥名称用于 {name}
                    </FieldLabel>
                    <InputGroup>
                      <InputGroupInput
                        {...field}
                        id={inputId}
                        placeholder={placeholder}
                        isError={Boolean(error)}
                        aria-describedby={error ? errorId : undefined}
                      />
                      <InputGroupAddon align="inline-end">
                        <Badge variant="warning">诱饵</Badge>
                      </InputGroupAddon>
                    </InputGroup>
                    <FieldError id={errorId}>{error?.message}</FieldError>
                  </Field>
                </>
              );
            }}
            control={control}
            name={fieldName}
          />
        ))}
      </div>
      <FieldError>{mappingError}</FieldError>
      <Alert variant="info">
        <InfoIcon />
        <AlertDescription>
          这些密钥在您的项目中会显示为普通密钥，但实际绑定到一个零权限的沙箱 IAM 用户。使用这些凭据发起的任何 API 调用都会触发告警。
        </AlertDescription>
      </Alert>
    </FieldSet>
  );
};
