import { useController, useFormContext } from "react-hook-form";

import { Field, FieldContent, FieldDescription, FieldTitle, Toggle } from "@app/components/v3";
import { useScopeVariant } from "@app/hooks";
import { TAuditLogStreamFilters } from "@app/hooks/api/auditLogStreams/types";

type FilterFormShape = {
  filters?: TAuditLogStreamFilters | null;
};

// Separate from products so "All products" streams don't receive session activity.
export const PamSessionActivityField = () => {
  const scopeVariant = useScopeVariant();
  const { control } = useFormContext<FilterFormShape>();
  const { field } = useController({ control, name: "filters.pamSessionActivity" });

  return (
    <div className="mt-8 flex flex-col gap-4">
      <Field orientation="horizontal">
        <FieldContent>
          <FieldTitle id="pam-session-activity-title">包含 PAM 会话活动</FieldTitle>
          <FieldDescription>
            同时发送在 PAM 会话中执行的每条命令、查询和请求（不包含 Windows 会话）。
          </FieldDescription>
        </FieldContent>
        <Toggle
          id="pam-session-activity"
          aria-labelledby="pam-session-activity-title"
          variant={scopeVariant}
          checked={Boolean(field.value)}
          onCheckedChange={(checked) => field.onChange(checked ? { includeOutput: false } : null)}
        />
      </Field>
      {field.value && (
        <Field orientation="horizontal" className="border-l border-border pl-4">
          <FieldContent>
            <FieldTitle id="pam-session-output-title">包含输出</FieldTitle>
            <FieldDescription>
              同时发送命令输出、查询结果以及可能包含敏感数据的请求和响应正文。
            </FieldDescription>
          </FieldContent>
          <Toggle
            id="pam-session-output"
            aria-labelledby="pam-session-output-title"
            variant={scopeVariant}
            checked={field.value.includeOutput}
            onCheckedChange={(includeOutput) => field.onChange({ includeOutput })}
          />
        </Field>
      )}
    </div>
  );
};
