import { Controller, useForm } from "react-hook-form";

import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  Input
} from "@app/components/v3";

import { AccessForm } from "./schemas";

type Props = { form: ReturnType<typeof useForm<AccessForm>> };

export const AccessStep = ({ form }: Props) => (
  <FieldGroup>
    <Controller
      name="slotLabel"
      control={form.control}
      render={({ field, fieldState: { error } }) => (
        <Field>
          <FieldLabel>
            插槽标签 <span className="text-danger">*</span>
          </FieldLabel>
          <FieldContent>
            <Input {...field} placeholder="fortanix-prod" isError={Boolean(error)} />
            <FieldDescription>
              Infisical 将在 HSM 上使用的槽位的 PKCS#11 令牌标签。如果不确定，请咨询您的 HSM 管理员。
            </FieldDescription>
            <FieldError errors={[error]} />
          </FieldContent>
        </Field>
      )}
    />

    <Controller
      name="pin"
      control={form.control}
      render={({ field, fieldState: { error } }) => (
        <Field>
          <FieldLabel>
            PIN <span className="text-danger">*</span>
          </FieldLabel>
          <FieldContent>
            <Input
              {...field}
              type="password"
              placeholder="输入插槽 PIN"
              autoComplete="new-password"
              isError={Boolean(error)}
            />
            <FieldDescription>
              Infisical 通过网关登录到该槽位所使用的 PIN。
            </FieldDescription>
            <FieldError errors={[error]} />
          </FieldContent>
        </Field>
      )}
    />

    <Controller
      name="keyNamePrefix"
      control={form.control}
      render={({ field, fieldState: { error } }) => (
        <Field>
          <FieldLabel>密钥标签前缀</FieldLabel>
          <FieldContent>
            <Input
              {...field}
              value={field.value ?? ""}
              placeholder="infisical-"
              isError={Boolean(error)}
            />
            <FieldDescription>
              前置添加到 Infisical 在此 HSM 上创建的每个密钥的标签中，便于您在 HSM 工具中进行识别。
            </FieldDescription>
            <FieldError errors={[error]} />
          </FieldContent>
        </Field>
      )}
    />
  </FieldGroup>
);
