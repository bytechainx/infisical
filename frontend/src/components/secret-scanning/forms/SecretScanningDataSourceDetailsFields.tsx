import { Controller, useFormContext } from "react-hook-form";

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

import { TSecretScanningDataSourceForm } from "./schemas";

export const SecretScanningDataSourceDetailsFields = () => {
  const { control } = useFormContext<TSecretScanningDataSourceForm>();

  return (
    <FieldGroup>
      <Controller
        render={({ field, fieldState: { error } }) => (
          <Field data-invalid={Boolean(error)}>
            <FieldLabel htmlFor="secret-scanning-data-source-name">名称</FieldLabel>
            <FieldContent>
              <Input
                {...field}
                id="secret-scanning-data-source-name"
                autoFocus
                placeholder="acme-org"
                autoComplete="off"
                isError={Boolean(error)}
                aria-describedby="secret-scanning-data-source-name-help"
              />
              <FieldDescription id="secret-scanning-data-source-name-help">
                显示在数据源列表、发现项和审计日志中。必须符合 Slug 格式要求。
              </FieldDescription>
              <FieldError errors={[error]} />
            </FieldContent>
          </Field>
        )}
        control={control}
        name="name"
      />
      <Controller
        render={({ field, fieldState: { error } }) => (
          <Field data-invalid={Boolean(error)}>
            <FieldLabel htmlFor="secret-scanning-data-source-description">
              描述（可选）
            </FieldLabel>
            <FieldContent>
              <TextArea
                {...field}
                id="secret-scanning-data-source-description"
                value={field.value ?? ""}
                placeholder="描述此数据源扫描的内容..."
                rows={4}
                aria-invalid={Boolean(error)}
              />
              <FieldError errors={[error]} />
            </FieldContent>
          </Field>
        )}
        control={control}
        name="description"
      />
    </FieldGroup>
  );
};
