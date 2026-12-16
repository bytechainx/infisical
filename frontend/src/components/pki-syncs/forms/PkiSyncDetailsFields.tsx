import { Controller, useFormContext } from "react-hook-form";

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input,
  TextArea
} from "@app/components/v3";

import { TPkiSyncForm } from "./schemas/pki-sync-schema";

export const PkiSyncDetailsFields = () => {
  const { control } = useFormContext<TPkiSyncForm>();

  return (
    <>
      <Controller
        control={control}
        name="name"
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field className="mb-4">
            <FieldLabel>名称</FieldLabel>
            <Input
              value={value ?? ""}
              onChange={onChange}
              placeholder="my-certificate-sync"
              isError={Boolean(error)}
              autoComplete="off"
              name="pki-sync-name"
            />
            {!error?.message && <FieldDescription>必须符合 slug 格式要求。</FieldDescription>}
            <FieldError errors={[error]} />
          </Field>
        )}
      />
      <Controller
        control={control}
        name="description"
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field className="mb-4">
            <FieldLabel>
              描述 <span className="text-muted">（可选）</span>
            </FieldLabel>
            <TextArea
              value={value ?? ""}
              onChange={onChange}
              placeholder="描述此同步的用途..."
              className="resize-none"
              rows={4}
              isError={Boolean(error)}
            />
            <FieldError errors={[error]} />
          </Field>
        )}
      />
    </>
  );
};
