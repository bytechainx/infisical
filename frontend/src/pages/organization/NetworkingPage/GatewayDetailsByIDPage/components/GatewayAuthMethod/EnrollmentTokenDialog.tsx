import { useEffect, useMemo, useState } from "react";

import {
  Badge,
  CodeBlock,
  Field,
  FieldDescription,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  TabsContent
} from "@app/components/v3";
import { useTimeRemaining } from "@app/hooks";
import { useGetRelays } from "@app/hooks/api/relays/queries";

type Props = {
  gatewayName: string;
  enrollmentToken: string;
  expiresAt: string;
  isDirect: boolean;
  listenAddress: string;
  onCommandDirtyChange: (isDirty: boolean) => void;
};

const AUTO_RELAY_OPTION = { id: "_auto", name: "Auto Select Relay" };

const PLACEHOLDER_ADDRESS = "<gateway-address>:8443";

// Renders a freshly minted token as inline deployment instructions.
export const EnrollmentTokenContent = ({
  gatewayName,
  enrollmentToken,
  expiresAt,
  isDirect,
  listenAddress,
  onCommandDirtyChange
}: Props) => {
  const { protocol, hostname, port } = window.location;
  const portSuffix = port && port !== "80" ? `:${port}` : "";
  const siteURL = `${protocol}//${hostname}${portSuffix}`;

  const { data: relays, isPending: isRelaysLoading } = useGetRelays();
  const [relay, setRelay] = useState<{ id: string; name: string }>(AUTO_RELAY_OPTION);
  const [commandRelay, setCommandRelay] = useState<{ id: string; name: string }>(AUTO_RELAY_OPTION);
  const { label: expiryLabel, isExpired } = useTimeRemaining(expiresAt);

  useEffect(() => {
    setCommandRelay(relay);
    // A newly minted token commits the currently selected relay to the displayed command.
  }, [enrollmentToken]);

  const isCommandDirty = !isDirect && relay.id !== commandRelay.id;

  useEffect(() => {
    onCommandDirtyChange(isCommandDirty);
  }, [isCommandDirty, onCommandDirtyChange]);

  const resolvedRelayName = isDirect || commandRelay.id === "_auto" ? "" : commandRelay.name;

  const cliCommand = useMemo(() => {
    const relayPart = resolvedRelayName ? ` --target-relay-name=${resolvedRelayName}` : "";
    const directPart = isDirect ? ` --listen-address=${listenAddress || PLACEHOLDER_ADDRESS}` : "";
    return `infisical gateway start ${gatewayName} --enroll-method=token --token=${enrollmentToken}${relayPart}${directPart} --domain=${siteURL}`;
  }, [gatewayName, enrollmentToken, isDirect, listenAddress, resolvedRelayName, siteURL]);

  const systemdInstallCommand = useMemo(() => {
    const relayPart = resolvedRelayName ? ` --target-relay-name=${resolvedRelayName}` : "";
    const directPart = isDirect ? ` --listen-address=${listenAddress || PLACEHOLDER_ADDRESS}` : "";
    return `sudo infisical gateway systemd install ${gatewayName} --enroll-method=token --token=${enrollmentToken}${relayPart}${directPart} --domain=${siteURL}`;
  }, [gatewayName, enrollmentToken, isDirect, listenAddress, resolvedRelayName, siteURL]);

  const startServiceCommand = `sudo systemctl start ${gatewayName}`;
  const commandLabel = (
    <span className="flex w-full items-center justify-between gap-2">
      <span>命令</span>
      <Badge className="tabular-nums" variant={isExpired ? "danger" : "neutral"}>
        {expiryLabel}
      </Badge>
    </span>
  );

  return (
    <div className="min-w-0 space-y-4">
      <TabsContent value="cli" className="min-w-0">
        <CodeBlock value={cliCommand} label={commandLabel} isCopyable={!isExpired} />
      </TabsContent>
      <TabsContent value="systemd" className="min-w-0 space-y-4">
        <CodeBlock
          value={systemdInstallCommand}
          isCopyable={!isExpired}
          label={
            <span className="flex w-full items-center justify-between gap-2">
              <span>安装服务</span>
              <Badge className="tabular-nums" variant={isExpired ? "danger" : "neutral"}>
                {expiryLabel}
              </Badge>
            </span>
          }
        />
        <CodeBlock value={startServiceCommand} label="启动服务" />
      </TabsContent>
      {!isDirect && (
        <Field>
          <Select
            value={relay.id}
            onValueChange={(id: string) =>
              setRelay(
                [AUTO_RELAY_OPTION, ...(relays || [])].find((item) => item.id === id) ||
                  AUTO_RELAY_OPTION
              )
            }
            disabled={isRelaysLoading}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="选择中继" />
            </SelectTrigger>
            <SelectContent>
              {[AUTO_RELAY_OPTION, ...(relays || [])].map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {relay.id !== "_auto" && (
            <FieldDescription>
              * 自动选择将选用健康的中继，并在需要时进行故障转移。
            </FieldDescription>
          )}
        </Field>
      )}
    </div>
  );
};
