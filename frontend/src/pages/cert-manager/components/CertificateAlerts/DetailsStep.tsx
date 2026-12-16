import { Controller, UseFormReturn, useWatch } from "react-hook-form";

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
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
  TextArea,
  Toggle
} from "@app/components/v3";
import { TCertificateAlertEventType } from "@app/hooks/api/alerts";

import {
  CERTIFICATE_ALERT_EVENT_LABELS,
  CertificateFilterKind,
  getAlertEventDescription,
  getFilterKinds,
  getScopeEventGroups,
  isExpiryEventType,
  TCertificateAlertForm,
  TCertificateAlertScope
} from "./types";

type Props = {
  form: UseFormReturn<TCertificateAlertForm>;
  scope: TCertificateAlertScope;
  isEditing: boolean;
};

export const DetailsStep = ({ form, scope, isEditing }: Props) => {
  const eventType = useWatch({ control: form.control, name: "eventType" });
  const eventGroups = getScopeEventGroups(scope);

  const onEventTypeChange = (
    next: TCertificateAlertEventType,
    onChange: (value: string) => void
  ) => {
    onChange(next);
    const nextKinds = getFilterKinds(next);
    Object.values(CertificateFilterKind)
      .filter((kind) => !nextKinds.includes(kind))
      .forEach((kind) => form.setValue(kind, undefined, { shouldDirty: true }));
  };

  return (
    <FieldGroup>
      <Controller
        name="eventType"
        control={form.control}
        render={({ field }) => (
          <Field>
            <FieldLabel>告警类型</FieldLabel>
            <FieldContent>
              <Select
                value={field.value}
                onValueChange={(next) =>
                  onEventTypeChange(next as TCertificateAlertEventType, field.onChange)
                }
                disabled={isEditing}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  {eventGroups.map((group, index) => (
                    <SelectGroup key={group.label}>
                      {index > 0 && <SelectSeparator />}
                      <SelectLabel>{group.label}</SelectLabel>
                      {group.events.map((event) => (
                        <SelectItem key={event} value={event}>
                          {CERTIFICATE_ALERT_EVENT_LABELS[event]}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  ))}
                </SelectContent>
              </Select>
              <FieldDescription>{getAlertEventDescription(scope, field.value)}</FieldDescription>
            </FieldContent>
          </Field>
        )}
      />
      <Controller
        name="name"
        control={form.control}
        render={({ field, fieldState: { error } }) => (
          <Field>
            <FieldLabel>告警名称</FieldLabel>
            <FieldContent>
              <Input
                {...field}
                placeholder="例如 tls-expiry-alert"
                isError={Boolean(error)}
                autoComplete="off"
              />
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
            <FieldLabel>描述（可选）</FieldLabel>
            <FieldContent>
              <TextArea
                {...field}
                placeholder="告警描述..."
                rows={3}
                isError={Boolean(error)}
              />
              <FieldDescription>包含在此告警发送的每条通知中。</FieldDescription>
              <FieldError errors={[error]} />
            </FieldContent>
          </Field>
        )}
      />
      {isExpiryEventType(eventType) && (
        <>
          <Controller
            name="alertBefore"
            control={form.control}
            render={({ field, fieldState: { error } }) => (
              <Field>
                <FieldLabel>提前告警</FieldLabel>
                <FieldContent>
                  <Input {...field} placeholder="30d" isError={Boolean(error)} autoComplete="off" />
                  <FieldDescription>
                    格式：数字 + 单位（d=天，w=周，m=月，y=年）。示例：30d
                  </FieldDescription>
                  <FieldError errors={[error]} />
                </FieldContent>
              </Field>
            )}
          />
          <Controller
            name="dailyReminder"
            control={form.control}
            render={({ field }) => (
              <Field orientation="horizontal">
                <FieldContent>
                  <FieldLabel htmlFor="certificate-alert-daily-reminder">
                    每日重复直至过期
                  </FieldLabel>
                  <FieldDescription>
                    自告警阈值起每天发送一次提醒，直至证书过期。
                  </FieldDescription>
                </FieldContent>
                <Toggle
                  id="certificate-alert-daily-reminder"
                  variant="project"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              </Field>
            )}
          />
        </>
      )}
    </FieldGroup>
  );
};
