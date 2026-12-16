import { Control, ControllerRenderProps, useController } from "react-hook-form";
import { InfoIcon } from "lucide-react";

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { describeDurationSeconds } from "@app/helpers/datetime";

import { SecondsDurationInput } from "./SecondsDurationInput";

type Props = {
  control: Control<any>;
  /** Server-enforced upper bound (seconds) shown in the "Max" helper. */
  maxAccessTokenTTL: number;
};

type TtlDurationFieldProps = {
  id: string;
  label: string;
  tooltip: string;
  field: ControllerRenderProps<any, string>;
  error?: string;
  maxLabel: string;
  zeroHint?: string;
};

const TtlDurationField = ({
  id,
  label,
  tooltip,
  field,
  error,
  maxLabel,
  zeroHint
}: TtlDurationFieldProps) => (
  <Field>
    <FieldLabel htmlFor={id} className="inline-flex items-center gap-1.5">
      {label}
      <Tooltip>
        <TooltipTrigger asChild>
          <InfoIcon className="size-3.5 text-muted" />
        </TooltipTrigger>
        <TooltipContent className="max-w-md">{tooltip}</TooltipContent>
      </Tooltip>
    </FieldLabel>
    <SecondsDurationInput
      id={id}
      field={field}
      unitAriaLabel={`${label} unit`}
      min="0"
      placeholder="30"
      isError={Boolean(error)}
    />
    <FieldDescription>
      最大： {maxLabel}.{zeroHint && ` ${zeroHint}`}
    </FieldDescription>
    <FieldError>{error}</FieldError>
  </Field>
);

/**
 * Shared editor for an identity auth method's `accessTokenTTL` and `accessTokenMaxTTL`
 * fields, which every auth method exposes identically. The form keeps both in seconds; the
 * inputs show an amount and a unit. Pair this with `superRefineAccessTokenTtl` in the form
 * schema to enforce TTL <= Max TTL.
 */
export const AccessTokenTtlFields = ({ control, maxAccessTokenTTL }: Props) => {
  const { field: ttlField, fieldState: ttlState } = useController({
    control,
    name: "accessTokenTTL"
  });
  const { field: maxTtlField, fieldState: maxTtlState } = useController({
    control,
    name: "accessTokenMaxTTL"
  });

  const maxLabel = describeDurationSeconds(maxAccessTokenTTL).label;

  return (
    <>
      <TtlDurationField
        id="accessTokenTTL"
        label="访问令牌有效期"
        tooltip="访问令牌的有效期。此值将在续期时作为参考。"
        field={ttlField}
        error={ttlState.error?.message}
        maxLabel={maxLabel}
      />
      <TtlDurationField
        id="accessTokenMaxTTL"
        label="访问令牌最长有效期"
        tooltip="访问令牌的最长有效期。此值将在续期时作为参考。"
        field={maxTtlField}
        error={maxTtlState.error?.message}
        maxLabel={maxLabel}
        zeroHint="0 means no maximum: tokens can be renewed indefinitely."
      />
    </>
  );
};
