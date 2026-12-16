import { Controller, UseFormReturn } from "react-hook-form";

import { Field, FieldContent, FieldError, FieldGroup, FieldLabel, Input } from "@app/components/v3";

import { CaWizardForm } from "./schemas";

type Props = {
  form: UseFormReturn<CaWizardForm>;
};

const SUBJECT_FIELDS: { name: keyof CaWizardForm; label: string; placeholder: string }[] = [
  { name: "commonName", label: "通用名称 (CN)", placeholder: "示例 CA" },
  { name: "organization", label: "组织 (O)", placeholder: "Acme Corp" },
  { name: "ou", label: "组织单位 (OU)", placeholder: "工程" },
  { name: "country", label: "国家/地区 (C)", placeholder: "美国" },
  { name: "province", label: "州/省 (ST)", placeholder: "加利福尼亚" },
  { name: "locality", label: "城市/地区 (L)", placeholder: "旧金山" }
];

export const SubjectStep = ({ form }: Props) => {
  return (
    <FieldGroup>
      {SUBJECT_FIELDS.map((subjectField) => (
        <Controller
          key={subjectField.name}
          name={subjectField.name}
          control={form.control}
          render={({ field, fieldState: { error } }) => (
            <Field>
              <FieldLabel>{subjectField.label}</FieldLabel>
              <FieldContent>
                <Input
                  {...field}
                  value={(field.value as string) ?? ""}
                  placeholder={subjectField.placeholder}
                  isError={Boolean(error)}
                />
                <FieldError errors={[error]} />
              </FieldContent>
            </Field>
          )}
        />
      ))}
    </FieldGroup>
  );
};
