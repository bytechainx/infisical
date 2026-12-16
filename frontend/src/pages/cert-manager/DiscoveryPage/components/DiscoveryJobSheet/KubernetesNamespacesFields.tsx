import { useState } from "react";
import { Controller, useController, useFormContext } from "react-hook-form";

import { Field, FieldDescription, FieldError, FieldLabel, TagsInput } from "@app/components/v3";
import { MAX_KUBERNETES_NAMESPACES } from "@app/helpers/pkiDiscovery";

import {
  TKubernetesDiscoveryJobForm,
  validateKubernetesNamespace
} from "./discovery-job-form-schema";

const NAMESPACE_SEPARATORS = [",", " "];
const NAMESPACE_PASTE_DELIMITER = /[\s,]+/;

export const KubernetesNamespacesFields = () => {
  const { control, clearErrors } = useFormContext<TKubernetesDiscoveryJobForm>();
  const [tagError, setTagError] = useState<string | null>(null);
  const { field: draftField, fieldState: draftState } = useController({
    control,
    name: "namespaceDraft"
  });

  return (
    <Controller
      control={control}
      name="namespaces"
      render={({ field: { value, onChange }, fieldState: { error } }) => {
        const message = tagError ?? draftState.error?.message ?? error?.message;
        const namespaces = value ?? [];
        return (
          <Field className="mb-4">
            <FieldLabel>
              命名空间 <span className="text-muted">（可选）</span>
            </FieldLabel>
            <TagsInput
              value={namespaces}
              onValueChange={onChange}
              validateTag={(tag, existing) => {
                if (existing.includes(tag)) return "This namespace is already in the list";
                if (existing.length >= MAX_KUBERNETES_NAMESPACES) {
                  return `Add up to ${MAX_KUBERNETES_NAMESPACES} namespaces`;
                }
                return validateKubernetesNamespace(tag);
              }}
              onValidationError={setTagError}
              inputValue={draftField.value ?? ""}
              onInputValueChange={(draft) => {
                draftField.onChange(draft);
                if (!draft.trim()) {
                  setTagError(null);
                  clearErrors("namespaceDraft");
                }
              }}
              separators={NAMESPACE_SEPARATORS}
              pasteDelimiter={NAMESPACE_PASTE_DELIMITER}
              placeholder="所有命名空间"
              isError={Boolean(message)}
              className="font-mono"
            />
            {message ? (
              <FieldError>{message}</FieldError>
            ) : (
              <FieldDescription>
                {namespaces.length
                  ? "每个集群中仅扫描这些命名空间。"
                  : "将扫描每个集群中的所有命名空间。添加命名空间以仅扫描指定范围。"}
              </FieldDescription>
            )}
          </Field>
        );
      }}
    />
  );
};
