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
  SelectValue
} from "@app/components/v3";

import { NO_WINDOW_LIMIT, WINDOW_DURATION_OPTIONS } from "./types";

type Props = {
  maxSignings: number | null;
  setMaxSignings: (v: number | null) => void;
  maxWindow: string | null;
  setMaxWindow: (v: string | null) => void;
  showError?: boolean;
};

export const LimitsStep = ({
  maxSignings,
  setMaxSignings,
  maxWindow,
  setMaxWindow,
  showError = false
}: Props) => (
  <>
    <h2 className="text-xl font-normal text-foreground">审批允许的操作</h2>
    <p className="mt-1 mb-4 text-sm text-label">
      批准后，定义其使用方式。至少需要设置一项限制。
    </p>

    <FieldGroup>
      <Field>
        <FieldLabel>每次审批的签名数</FieldLabel>
        <FieldContent>
          <Input
            type="number"
            min={1}
            value={maxSignings ?? ""}
            onChange={(e) => setMaxSignings(e.target.value ? Number(e.target.value) : null)}
            placeholder="10"
            isError={showError}
          />
          <FieldDescription>
            单次审批可用于签名的次数。留空表示不限制。
          </FieldDescription>
          {showError && (
            <FieldError
              errors={[{ message: "Set a limit here or pick a signing window below." }]}
            />
          )}
        </FieldContent>
      </Field>

      <Field>
        <FieldLabel>签名窗口期</FieldLabel>
        <FieldContent>
          <Select
            value={maxWindow ?? NO_WINDOW_LIMIT}
            onValueChange={(v) => setMaxWindow(v === NO_WINDOW_LIMIT ? null : v)}
          >
            <SelectTrigger className="w-full" isError={showError}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {WINDOW_DURATION_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldDescription>
            请求可申请的最长签名时间窗口。该时间窗口从请求获批之时起计算。
          </FieldDescription>
          {showError && (
            <FieldError
              errors={[{ message: "Pick a window here or set signatures per approval." }]}
            />
          )}
        </FieldContent>
      </Field>
    </FieldGroup>
  </>
);
