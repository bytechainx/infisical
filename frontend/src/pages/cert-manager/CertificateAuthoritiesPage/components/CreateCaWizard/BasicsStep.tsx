import { Controller, UseFormReturn, useWatch } from "react-hook-form";
import slugify from "@sindresorhus/slugify";

import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Toggle
} from "@app/components/v3";
import { InternalCaType } from "@app/hooks/api/ca/enums";

import { CaWizardForm } from "./schemas";

type Props = {
  form: UseFormReturn<CaWizardForm>;
};

export const BasicsStep = ({ form }: Props) => {
  const [type, commonName] = useWatch({ control: form.control, name: ["type", "commonName"] });
  const commonNameSlug = slugify(commonName ?? "", { lowercase: true, decamelize: false });
  const suggestedName = (
    commonNameSlug.split("-").includes(type)
      ? commonNameSlug
      : [type, commonNameSlug || "ca"].join("-")
  )
    .slice(0, 64)
    .replace(/-+$/, "");

  return (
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
                placeholder="my-internal-ca"
                suggestedValue={suggestedName}
                isError={Boolean(error)}
                autoComplete="off"
                name="certificate-authority-name"
              />
              <FieldDescription>用于引用此 CA 的唯一标识 (Slug)。</FieldDescription>
              <FieldError errors={[error]} />
            </FieldContent>
          </Field>
        )}
      />

      <Controller
        name="type"
        control={form.control}
        render={({ field }) => (
          <Field>
            <FieldLabel>
              CA 类型 <span className="text-danger">*</span>
            </FieldLabel>
            <FieldContent>
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  <SelectItem value={InternalCaType.ROOT}>根目录</SelectItem>
                  <SelectItem value={InternalCaType.INTERMEDIATE}>中间 CA</SelectItem>
                </SelectContent>
              </Select>
              <FieldDescription>
                {field.value === InternalCaType.ROOT
                  ? "自签名并立即生效。"
                  : "已创建，正等待证书；请生成其 CSR 并由父级 CA 签发。"}
              </FieldDescription>
            </FieldContent>
          </Field>
        )}
      />

      <Controller
        name="hasDeleteProtection"
        control={form.control}
        render={({ field: { value, onChange } }) => (
          <Field orientation="horizontal">
            <FieldContent>
              <FieldLabel htmlFor="ca-delete-protection">删除保护</FieldLabel>
              <FieldDescription>
                在关闭此选项前，防止此证书颁发机构被删除。
              </FieldDescription>
            </FieldContent>
            <Toggle
              id="ca-delete-protection"
              variant="project"
              checked={value}
              onCheckedChange={onChange}
            />
          </Field>
        )}
      />
    </FieldGroup>
  );
};
