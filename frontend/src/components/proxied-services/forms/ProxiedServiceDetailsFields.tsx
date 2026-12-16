import { Controller, useFormContext } from "react-hook-form";
import { InfoIcon } from "lucide-react";

import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldTitle,
  Input,
  Toggle,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";

import { TProxiedServiceForm } from "./schema";

type Props = {
  isDuplicateName?: boolean;
};

export const ProxiedServiceDetailsFields = ({ isDuplicateName }: Props) => {
  const {
    control,
    register,
    formState: { errors }
  } = useFormContext<TProxiedServiceForm>();

  return (
    <div className="flex flex-col gap-4">
      <Field>
        <FieldLabel>服务名称</FieldLabel>
        <FieldContent>
          <Input
            placeholder="stripe-api"
            isError={Boolean(errors.name) || isDuplicateName}
            {...register("name")}
            autoComplete="off"
          />
          <FieldDescription>仅限小写字母、数字和连字符。</FieldDescription>
          <FieldError errors={[errors.name]} />
          {isDuplicateName && !errors.name && (
            <FieldError>此文件夹中已存在同名的代理服务。</FieldError>
          )}
        </FieldContent>
      </Field>

      <Field>
        <FieldLabel>
          主机模式
          <Tooltip>
            <TooltipTrigger asChild>
              <InfoIcon />
            </TooltipTrigger>
            <TooltipContent className="max-w-xs">
              <p>
                此服务代理其流量的主机。多个主机请用逗号分隔，例如：
              </p>
              <p className="mt-1.5 font-mono">
                api.stripe.com, *.github.com/v1/*, internal.corp.com:8443
              </p>
            </TooltipContent>
          </Tooltip>
        </FieldLabel>
        <FieldContent>
          <Input
            placeholder="api.stripe.com, *.github.com/v1/*"
            isError={Boolean(errors.hostPattern)}
            {...register("hostPattern")}
          />
          <FieldError errors={[errors.hostPattern]} />
        </FieldContent>
      </Field>

      <Controller
        control={control}
        name="isEnabled"
        render={({ field }) => (
          <Field orientation="horizontal">
            <FieldContent>
              <FieldTitle>已启用</FieldTitle>
              <FieldDescription>
                关闭时，代理将停止中转此服务的流量。
              </FieldDescription>
            </FieldContent>
            <Toggle
              id="proxied-service-enabled"
              variant="project"
              checked={field.value}
              onCheckedChange={field.onChange}
            />
          </Field>
        )}
      />
    </div>
  );
};
