import { Controller, useForm } from "react-hook-form";

import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  Input,
  TextArea
} from "@app/components/v3";

import { BasicsForm } from "./schemas";

type BasicsStepProps = { form: ReturnType<typeof useForm<BasicsForm>> };

export const BasicsStep = ({ form }: BasicsStepProps) => (
  <FieldGroup>
    <Controller
      name="name"
      control={form.control}
      render={({ field, fieldState: { error } }) => (
        <Field>
          <FieldLabel>
            签名者名称 <span className="text-danger">*</span>
          </FieldLabel>
          <FieldContent>
            <Input
              {...field}
              placeholder="例如 mobile-app-prod"
              isError={Boolean(error)}
              autoComplete="off"
              name="signer-name"
            />
            <FieldDescription>小写字母，使用连字符分隔。</FieldDescription>
            <FieldError errors={[error]} />
          </FieldContent>
        </Field>
      )}
    />
    <Controller
      name="description"
      control={form.control}
      render={({ field, fieldState: { error } }) => (
        <Field>
          <FieldLabel>描述</FieldLabel>
          <FieldContent>
            <TextArea
              {...field}
              value={field.value ?? ""}
              placeholder="此签名者用于签名的内容（例如 iOS + Android 生产包）。"
              rows={3}
              isError={Boolean(error)}
            />
            <FieldError errors={[error]} />
          </FieldContent>
        </Field>
      )}
    />
  </FieldGroup>
);
