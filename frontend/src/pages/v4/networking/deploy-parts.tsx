import { Alert } from "@infisical/cipher/ui/alert";
import { Badge } from "@infisical/cipher/ui/badge";
import { Combobox } from "@infisical/cipher/ui/combobox";
import { Field } from "@infisical/cipher/ui/field";

import { useTimeRemaining } from "@app/hooks/useTimeRemaining";

import { useV4Adapter } from "../data/adapters";

export const AUTO_RELAY = { id: "_auto", name: "Auto Select Relay" };

export type RelayChoice = { id: string; name: string };

export const PLACEHOLDER_ADDRESS = "<gateway-address>:8443";

export const siteUrl = () => {
  const { protocol, hostname, port } = window.location;
  return `${protocol}//${hostname}${port && port !== "80" ? `:${port}` : ""}`;
};

export const DeployRestricted = ({ resource }: { resource: "gateway" | "relay" }) => (
  <Alert tone="warn" title="访问受限">
    {`您没有权限生成 ${resource} 部署命令。`}
  </Alert>
);

export const RelaySelect = ({
  value,
  onChange
}: {
  value: RelayChoice;
  onChange: (relay: RelayChoice) => void;
}) => {
  const { data: relays, isPending } = useV4Adapter("networking").useRelays();
  const choices = [AUTO_RELAY, ...(relays ?? [])];
  return (
    <Field
      label="中继"
      description={
        value.id === AUTO_RELAY.id
          ? undefined
          : "自动选择会挑选健康的中继，并在需要时进行故障转移。"
      }
    >
      <Combobox
        label="中继"
        value={value.id}
        disabled={isPending}
        placeholder="选择中继"
        options={choices.map((relay) => ({ value: relay.id, label: relay.name }))}
        onValueChange={(id) => onChange(choices.find((relay) => relay.id === id) ?? AUTO_RELAY)}
      />
    </Field>
  );
};

export const useEnrollmentExpiry = (expiresAt?: string) => {
  const { label, isExpired } = useTimeRemaining(expiresAt);
  return {
    isExpired,
    badge: expiresAt ? (
      <Badge tone={isExpired ? "bad" : "soft"} mono>
        {label}
      </Badge>
    ) : undefined
  };
};
