import { Controller, useFormContext } from "react-hook-form";

import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  TextArea,
  Toggle
} from "@app/components/v3";

import { TDiscoveryJobForm } from "./discovery-job-form-schema";

export const SCAN_INTERVAL_OPTIONS = [
  { value: 1, label: "每日" },
  { value: 7, label: "每周" },
  { value: 14, label: "每 2 周" },
  { value: 30, label: "每月" }
];

export const DiscoveryDetailsFields = () => {
  const { control, watch } = useFormContext<TDiscoveryJobForm>();
  const isAutoScanEnabled = watch("isAutoScanEnabled");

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
              placeholder="my-discovery-job"
              isError={Boolean(error)}
              autoComplete="off"
              name="discovery-job-name"
            />
            {!error?.message && (
              <FieldDescription>小写字母、数字和连字符</FieldDescription>
            )}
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
              placeholder="描述此任务查找的内容..."
              className="resize-none"
              rows={3}
              isError={Boolean(error)}
            />
            <FieldError errors={[error]} />
          </Field>
        )}
      />
      <Controller
        control={control}
        name="isAutoScanEnabled"
        render={({ field: { value, onChange } }) => (
          <Field orientation="horizontal" className="mb-4">
            <FieldContent>
              <Label htmlFor="auto-scan-enabled">按计划扫描</Label>
              <FieldDescription>关闭后仅在您手动启动时进行扫描。</FieldDescription>
            </FieldContent>
            <Toggle
              id="auto-scan-enabled"
              variant="project"
              checked={value}
              onCheckedChange={onChange}
            />
          </Field>
        )}
      />
      {isAutoScanEnabled && (
        <Controller
          control={control}
          name="scanIntervalDays"
          render={({ field: { value, onChange } }) => (
            <Field className="mb-4">
              <FieldLabel>扫描间隔</FieldLabel>
              <Select value={String(value)} onValueChange={(next) => onChange(Number(next))}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  {SCAN_INTERVAL_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={String(option.value)}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}
        />
      )}
    </>
  );
};
