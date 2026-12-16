import { Control, Controller, UseFormSetValue } from "react-hook-form";

import {
  Checkbox,
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input
} from "@app/components/v3";

type Props = {
  control: Control<any>;
  setValue: UseFormSetValue<any>;
  isCA: boolean;
  templateRequiresCA: boolean;
  maxPathLength?: number;
  isPathLengthRequired?: boolean;
  idPrefix?: string;
};

export const BasicConstraintsField = ({
  control,
  setValue,
  isCA,
  templateRequiresCA,
  maxPathLength,
  isPathLengthRequired = false,
  idPrefix = "basic-constraints"
}: Props) => (
  <div>
    <p className="text-sm font-medium text-foreground">基本约束</p>
    <div className="mt-4 space-y-4">
      <Controller
        control={control}
        name="basicConstraints.isCA"
        render={({ field: { value, onChange } }) => (
          <div className="flex items-start gap-3">
            <Checkbox
              id={`${idPrefix}-isCA`}
              variant="project"
              isChecked={templateRequiresCA || value || false}
              isDisabled={templateRequiresCA}
              onCheckedChange={(checked) => {
                if (templateRequiresCA) return;
                onChange(checked);
                if (!checked) setValue("basicConstraints.pathLength", null);
              }}
            />
            <span className="text-sm text-foreground">
              作为证书颁发机构签发
              <span className="mt-1 block text-xs text-muted">
                此证书将携带 CA:TRUE 扩展签发。
              </span>
            </span>
          </div>
        )}
      />

      {isCA && (
        <Controller
          control={control}
          name="basicConstraints.pathLength"
          render={({ field, fieldState: { error } }) => (
            <Field>
              <FieldLabel>
                路径长度 {isPathLengthRequired && <span className="text-danger">*</span>}
              </FieldLabel>
              <Input
                {...field}
                type="number"
                min={0}
                max={maxPathLength}
                isError={Boolean(error)}
                placeholder={
                  isPathLengthRequired
                    ? "输入路径长度（必填）"
                    : "留空表示无限制"
                }
                value={field.value ?? ""}
                onChange={(e) => {
                  const raw = e.target.value;
                  if (raw === "") {
                    field.onChange(null);
                    return;
                  }
                  const parsed = parseInt(raw, 10);
                  field.onChange(Number.isNaN(parsed) ? null : parsed);
                }}
              />
              <FieldDescription>
                {maxPathLength !== undefined
                  ? `设置此 CA 证书的 pathLen。用于控制其下可存在多少级子 CA。此 CA 支持 0 到 ${maxPathLength}；0 表示仅可签发终端实体证书。`
                  : "设置此 CA 证书的 pathLen，控制其下最多可存在的子 CA 层级数。留空表示无限制；0 表示仅可签发终端实体证书。"}
              </FieldDescription>
              <FieldError errors={[error]} />
            </Field>
          )}
        />
      )}
    </div>
  </div>
);
