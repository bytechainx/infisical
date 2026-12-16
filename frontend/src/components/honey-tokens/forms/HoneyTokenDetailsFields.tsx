import { Controller, useFormContext, useWatch } from "react-hook-form";
import slugify from "@sindresorhus/slugify";

import { Field, FieldContent, FieldError, FieldLabel, Input, TextArea } from "@app/components/v3";
import { HONEY_TOKEN_MAP } from "@app/helpers/honeyTokens";

import { THoneyTokenForm } from "./schemas";

type Props = {
  isUpdate: boolean;
};

export const HoneyTokenDetailsFields = ({ isUpdate }: Props) => {
  const { control } = useFormContext<THoneyTokenForm>();
  const [type, environment] = useWatch({ control, name: ["type", "environment"] });

  const suggestedName =
    isUpdate || !environment?.slug
      ? ""
      : slugify(`${HONEY_TOKEN_MAP[type].name} honey token ${environment.slug}`, {
          lowercase: true,
          decamelize: false
        })
          .slice(0, 64)
          .replace(/-+$/, "");

  return (
    <div className="flex flex-col gap-4">
      <Controller
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field>
            <FieldLabel>名称</FieldLabel>
            <FieldContent>
              <Input
                autoFocus
                value={value}
                onChange={onChange}
                suggestedValue={suggestedName}
                placeholder="aws-canary-prod-key"
                isError={Boolean(error)}
                autoComplete="off"
                name="honey-token-name"
              />
              {error && <FieldError>{error.message}</FieldError>}
            </FieldContent>
          </Field>
        )}
        control={control}
        name="name"
      />
      <Controller
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field>
            <FieldLabel>
              描述 <span className="text-muted-foreground text-xs">（可选）</span>
            </FieldLabel>
            <FieldContent>
              <TextArea
                value={value ?? ""}
                onChange={onChange}
                placeholder="描述此诱饵的部署位置及应由谁响应..."
                className="resize-none!"
                rows={4}
              />
              {error && <FieldError>{error.message}</FieldError>}
            </FieldContent>
          </Field>
        )}
        control={control}
        name="description"
      />
    </div>
  );
};
