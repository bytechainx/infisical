import { Controller, useFormContext } from "react-hook-form";

import { TSecretRotationV2Form } from "@app/components/secret-rotations-v2/forms/schemas";
import { FieldLabelWithTooltip } from "@app/components/secret-rotations-v2/forms/shared";
import { Field, FieldError, Input } from "@app/components/v3";
import { SecretRotation } from "@app/hooks/api/secretRotationsV2";

import { PasswordRequirementsFields } from "./shared";

export const RedisCredentialsRotationParametersFields = () => {
  const { control } = useFormContext<
    TSecretRotationV2Form & {
      type: SecretRotation.RedisCredentials;
    }
  >();

  return (
    <>
      <div>
        <Controller
          control={control}
          name="parameters.permissionScope"
          defaultValue=""
          render={({ field: { value, onChange, onBlur, ref }, fieldState: { error } }) => (
            <Field data-invalid={Boolean(error)}>
              <FieldLabelWithTooltip
                htmlFor="redis-permission-scope"
                tooltipClassName="max-w-160 w-full"
                tooltip={
                  <div className="flex flex-col gap-4">
                    <p>
                      这是将为签发的 Redis 用户设置的访问控制权限。格式必须为有效的 Redis ACL 模式。
                    </p>
                    <p>
                      默认值为{" "}
                      <code className="rounded-sm bg-container px-1 py-0.5 font-mono font-medium text-foreground">
                        ~* +@all
                      </code>
                      。您可以根据需要进行修改。
                    </p>
                    <p>
                      如需了解更多信息，请参阅{" "}
                      <a
                        className="font-medium underline"
                        href="https://redis.io/docs/latest/operate/oss_and_stack/management/security/acl/"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Redis ACL 文档
                      </a>
                      .
                    </p>
                  </div>
                }
              >
                权限范围
              </FieldLabelWithTooltip>
              <Input
                ref={ref}
                id="redis-permission-scope"
                value={value}
                onBlur={onBlur}
                onChange={onChange}
                placeholder="~* +@read @write"
                isError={Boolean(error)}
              />
              <FieldError>{error?.message}</FieldError>
            </Field>
          )}
        />
      </div>

      <PasswordRequirementsFields />
    </>
  );
};
