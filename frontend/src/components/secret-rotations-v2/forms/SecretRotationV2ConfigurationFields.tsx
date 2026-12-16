import { Controller, useFormContext } from "react-hook-form";
import { format, setHours, setMinutes } from "date-fns";
import { TriangleAlertIcon } from "lucide-react";

import {
  Alert,
  AlertDescription,
  Combobox,
  Field,
  FieldContent,
  FieldError,
  FieldFeedback,
  FieldLabel,
  Input,
  Label,
  Toggle
} from "@app/components/v3";
import {
  getRotateAtLocal,
  IS_ROTATION_DUAL_CREDENTIALS,
  SECRET_ROTATION_MAP
} from "@app/helpers/secretRotationsV2";
import { ProjectEnv } from "@app/hooks/api/projects/types";
import { SecretRotation } from "@app/hooks/api/secretRotationsV2";

import { TSecretRotationV2Form } from "./schemas";
import { SecretRotationV2ConnectionField } from "./SecretRotationV2ConnectionField";

type Props = {
  isUpdate: boolean;
  environments?: ProjectEnv[];
};

export const SecretRotationV2ConfigurationFields = ({ isUpdate, environments }: Props) => {
  const { control, watch, setValue } = useFormContext<TSecretRotationV2Form>();

  const [type, isAutoRotationEnabled] = watch(["type", "isAutoRotationEnabled"]);

  return (
    <div className="space-y-4">
      {!isUpdate && environments && (
        <Controller
          control={control}
          name="environment"
          render={({ field: { value, onChange, onBlur }, fieldState: { error } }) => (
            <Field data-invalid={Boolean(error)}>
              <FieldLabel htmlFor="secret-rotation-environment">环境</FieldLabel>
              <Combobox
                id="secret-rotation-environment"
                value={value ?? null}
                onBlur={onBlur}
                onValueChange={onChange}
                isClearable={false}
                options={environments}
                placeholder="选择环境..."
                getOptionLabel={(option) => option.name}
                getOptionValue={(option) => option.id}
                getOptionKeywords={(option) => [option.id]}
                isError={Boolean(error)}
              />
              <FieldError>{error?.message}</FieldError>
            </Field>
          )}
        />
      )}

      <SecretRotationV2ConnectionField
        isUpdate={isUpdate}
        onChange={() => {
          // GitLab IDs are only unique per instance, so a selection made with another connection can name a
          // different group or service account
          if (
            type !== SecretRotation.GitLabServiceAccountToken &&
            type !== SecretRotation.GitLabGroupAccessToken
          )
            return;
          setValue("parameters.groupId", "");
          if (type === SecretRotation.GitLabServiceAccountToken)
            setValue("parameters.serviceAccountId", "");
        }}
      />
      <Controller
        render={({ field: { value, onChange, onBlur, ref }, fieldState: { error } }) => (
          <Field data-invalid={Boolean(error)}>
            <FieldLabel htmlFor="secret-rotation-interval">轮换间隔（天）</FieldLabel>
            <Input
              ref={ref}
              id="secret-rotation-interval"
              value={value}
              type="number"
              onBlur={onBlur}
              onChange={onChange}
              min={1}
              placeholder="30"
              isError={Boolean(error)}
            />
            <FieldError>{error?.message}</FieldError>
          </Field>
        )}
        control={control}
        name="rotationInterval"
      />
      <Controller
        render={({ field: { value, onChange, onBlur, ref }, fieldState: { error } }) => {
          return (
            <Field data-invalid={Boolean(error)}>
              <FieldLabel htmlFor="secret-rotation-rotate-at">轮换时间（本地时间）</FieldLabel>
              <Input
                ref={ref}
                id="secret-rotation-rotate-at"
                type="time"
                value={format(getRotateAtLocal(value), "HH:mm")}
                onBlur={onBlur}
                onChange={(e) => {
                  const time = e.target.value;
                  if (!time) return;
                  const [hours, minutes] = time.split(":").map((str) => parseInt(str, 10));
                  const newSelectedDate = setHours(setMinutes(new Date(), minutes), hours);
                  const next = {
                    hours: newSelectedDate.getUTCHours(),
                    minutes: newSelectedDate.getUTCMinutes()
                  };
                  // Avoid mount/normalization writes that round-trip to the same UTC time.
                  if (next.hours === value.hours && next.minutes === value.minutes) return;
                  onChange(next);
                }}
                className="scheme-dark [&::-webkit-calendar-picker-indicator]:hidden"
                isError={Boolean(error)}
              />
              <FieldError>{error?.message}</FieldError>
            </Field>
          );
        }}
        control={control}
        name="rotateAtUtc"
      />
      <Controller
        control={control}
        name="isAutoRotationEnabled"
        render={({ field: { value, onChange, onBlur, ref }, fieldState: { error } }) => {
          return (
            <Field data-invalid={Boolean(error)} orientation="horizontal">
              <FieldContent>
                <Label htmlFor="auto-rotation-enabled">
                  自动轮换 {value ? "已启用" : "已禁用"}
                </Label>
                <FieldFeedback
                  id="auto-rotation-enabled-feedback"
                  description={
                    value
                      ? "当经过上面指定的轮换间隔后，密钥将自动轮换。"
                      : "密钥不会自动轮换。您仍可手动轮换密钥。"
                  }
                  error={error?.message}
                />
              </FieldContent>
              <Toggle
                ref={ref}
                id="auto-rotation-enabled"
                variant="project"
                checked={value}
                onBlur={onBlur}
                onCheckedChange={onChange}
                aria-invalid={Boolean(error)}
                aria-describedby="auto-rotation-enabled-feedback"
              />
            </Field>
          );
        }}
      />
      {!IS_ROTATION_DUAL_CREDENTIALS[type] && isAutoRotationEnabled && (
        <Alert variant="warning">
          <TriangleAlertIcon />
          <AlertDescription>
            由于 {SECRET_ROTATION_MAP[type].name} 对于轮换单个凭据集的轮换任务，自动轮换可能会导致服务中断。如需确保服务连续性，建议禁用此选项。{" "}
            <a
              href="https://infisical.com/docs/documentation/platform/secret-rotation/overview#how-rotation-works"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:text-foreground"
            >
              了解更多
            </a>
            .
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
};
