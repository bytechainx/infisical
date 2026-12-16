import { useId } from "react";
import { Controller, useFormContext } from "react-hook-form";

import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input
} from "@app/components/v3";

import { TServiceForm } from "./serviceSchema";

export const DescriptionField = ({ placeholder }: { placeholder: string }) => {
  const { control } = useFormContext<TServiceForm>();
  const inputId = useId();

  return (
    <Controller
      control={control}
      name="description"
      render={({ field, fieldState }) => (
        <Field>
          <FieldLabel htmlFor={inputId}>
            描述 <span className="text-muted">（可选）</span>
          </FieldLabel>
          <FieldContent>
            <Input
              {...field}
              id={inputId}
              placeholder={placeholder}
              isError={Boolean(fieldState.error)}
            />
            <FieldDescription>
              会话中的 Agent 可以读取此内容，因此切勿包含凭据。
            </FieldDescription>
            <FieldError>{fieldState.error?.message}</FieldError>
          </FieldContent>
        </Field>
      )}
    />
  );
};
