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

type Props = { form: ReturnType<typeof useForm<BasicsForm>> };

export const BasicsStep = ({ form }: Props) => (
  <FieldGroup>
    <Controller
      name="name"
      control={form.control}
      render={({ field, fieldState: { error } }) => (
        <Field>
          <FieldLabel>
            名称 <span className="text-danger">*</span>
          </FieldLabel>
          <FieldContent>
            <Input
              {...field}
              placeholder="fortanix-prod"
              isError={Boolean(error)}
              autoComplete="off"
              name="hsm-connector-name"
            />
            <FieldDescription>
              便于日后识别此连接器的描述性名称。仅支持小写字母、数字和短横线。
            </FieldDescription>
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
              placeholder="此 HSM 的用途（例如：生产环境）。"
              rows={3}
              isError={Boolean(error)}
            />
            <FieldDescription>可选。供团队参考的说明。</FieldDescription>
            <FieldError errors={[error]} />
          </FieldContent>
        </Field>
      )}
    />
  </FieldGroup>
);
