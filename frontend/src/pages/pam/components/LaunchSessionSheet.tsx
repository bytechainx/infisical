import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Copy, Globe, Laptop, Rocket, Terminal } from "lucide-react";

import { copyToClipboardOrNotify, createNotification } from "@app/components/notifications";
import {
  Alert,
  AlertDescription,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Field,
  FieldLabel,
  IconButton,
  RadioGroup,
  RadioGroupItem
} from "@app/components/v3";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@app/components/v3/generic/Select";
import { useOrganization } from "@app/context";
import { TAccessiblePamAccount } from "@app/hooks/api/pam";
import { PamSheetTab } from "@app/hooks/usePamSheetState";

import { useAccountSheetDetails } from "./accountSheetDetails";
import { PamDetailSheet } from "./PamDetailSheet";

type Props = {
  account: TAccessiblePamAccount | null;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
};

type LaunchMethod = "browser" | "cli";

const LaunchTab = ({
  account,
  supportsWebAccess,
  webAccessUnavailableReason,
  hosts
}: {
  account: TAccessiblePamAccount;
  supportsWebAccess: boolean;
  webAccessUnavailableReason: string | null;
  hosts: string[];
}) => {
  const { currentOrg } = useOrganization();
  const browserDisabled = Boolean(webAccessUnavailableReason);
  const [method, setMethod] = useState<LaunchMethod>(supportsWebAccess ? "browser" : "cli");
  // The reason arrives with the account, after this state is seeded, so the render has to re-decide.
  const effectiveMethod: LaunchMethod = browserDisabled ? "cli" : method;

  const needsHost = hosts.length > 1;
  const [selectedHost, setSelectedHost] = useState<string | undefined>(
    needsHost ? undefined : hosts[0]
  );
  const hostMissing = needsHost && !selectedHost;

  const cliHost = selectedHost ?? (needsHost ? "HOST" : undefined);
  const cliCommand = `infisical pam access ${account.folderName}/${account.name}${
    cliHost ? ` --target '${cliHost}'` : ""
  } --domain '${window.location.origin}'`;
  const handleCopyCommand = async () => {
    if (!(await copyToClipboardOrNotify(cliCommand))) return;
    createNotification({ text: "命令已复制到剪贴板", type: "success" });
  };

  return (
    <div className="flex flex-1 flex-col gap-4 p-4">
      <Card>
        <CardHeader className="border-b">
          <CardTitle className="text-base">启动会话</CardTitle>
          <CardDescription>选择连接到此账户的方式。</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          {needsHost && (
            <div>
              <p className="mb-2.5 text-sm font-medium text-foreground">主机</p>
              <Select value={selectedHost ?? ""} onValueChange={setSelectedHost}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="选择主机" />
                </SelectTrigger>
                <SelectContent position="popper">
                  {hosts.map((host) => (
                    <SelectItem key={host} value={host}>
                      {host}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {supportsWebAccess && (
            <div>
              <p className="mb-3 text-sm font-medium text-foreground">启动方式</p>
              <RadioGroup
                value={effectiveMethod}
                onValueChange={(value) => setMethod(value as LaunchMethod)}
                className="grid-cols-2 gap-3"
              >
                <FieldLabel htmlFor="launch-browser" variant="pam">
                  <Field orientation="horizontal" className="items-center gap-3">
                    <Globe className="size-5 shrink-0 text-foreground" />
                    <div className="flex-1 text-left">
                      <p className="text-sm font-medium text-foreground">浏览器</p>
                      <p className="text-xs text-muted">
                        {webAccessUnavailableReason ?? "直接从浏览器连接。"}
                      </p>
                    </div>
                    <RadioGroupItem
                      id="launch-browser"
                      value="browser"
                      disabled={browserDisabled}
                      className="sr-only"
                    />
                  </Field>
                </FieldLabel>
                <FieldLabel htmlFor="launch-cli" variant="pam">
                  <Field orientation="horizontal" className="items-center gap-3">
                    <Terminal className="size-5 shrink-0 text-foreground" />
                    <div className="flex-1 text-left">
                      <p className="text-sm font-medium text-foreground">CLI</p>
                      <p className="text-xs text-muted">
                        在 Infisical CLI 中使用自定义客户端。
                      </p>
                    </div>
                    <RadioGroupItem id="launch-cli" value="cli" className="sr-only" />
                  </Field>
                </FieldLabel>
              </RadioGroup>
            </div>
          )}

          {account.requireDevicePosture && (
            <Alert variant="info">
              <Laptop />
              <AlertDescription>
                {effectiveMethod === "browser"
                  ? "此账户要求设备通过安全态势检查。在会话开启前，您需要使用 Infisical CLI 验证此设备。"
                  : "此账户要求设备通过安全态势检查。运行命令时，CLI 将检查此设备。"}
              </AlertDescription>
            </Alert>
          )}

          {effectiveMethod === "browser" && (
            <div>
              <p className="mb-2.5 text-sm text-foreground">启动浏览器客户端</p>
              {hostMissing ? (
                <Button variant="pam" className="w-full" isDisabled>
                  <Rocket className="size-4" />
                  在浏览器中连接
                </Button>
              ) : (
                <Button variant="pam" className="w-full" asChild>
                  <Link
                    to="/organizations/$orgId/pam/accounts/$accountType/$accountId/access"
                    params={{
                      orgId: currentOrg.id,
                      accountType: account.accountType,
                      accountId: account.id
                    }}
                    search={{ host: selectedHost }}
                    target="_blank"
                  >
                    <Rocket className="size-4" />
                    在浏览器中连接
                  </Link>
                </Button>
              )}
            </div>
          )}

          {effectiveMethod === "cli" && (
            <div>
              <p className="mb-2.5 text-sm text-foreground">运行此命令</p>
              <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-container px-4 py-3">
                <code className="font-mono text-sm break-all text-foreground">
                  <span className="text-product-pam">$</span> {cliCommand}
                </code>
                <IconButton
                  variant="ghost"
                  aria-label="复制命令"
                  onClick={handleCopyCommand}
                  className="shrink-0 text-muted hover:text-foreground"
                >
                  <Copy className="size-4" />
                </IconButton>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export const LaunchSessionSheet = ({ account, isOpen, onOpenChange }: Props) => {
  const { typeMeta, typeName, subtitle, metadata, hosts, webAccessUnavailableReason } =
    useAccountSheetDetails(account, isOpen);

  if (!account) return null;

  const supportsWebAccess = Boolean(typeMeta?.supportsWebAccess);

  return (
    <PamDetailSheet
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      accountType={account.accountType}
      title={account.name}
      subtitle={subtitle}
      typeBadge={typeName}
      metadata={metadata}
      tabs={[
        {
          value: PamSheetTab.Launch,
          label: "启动",
          icon: <Rocket className="mr-1.5 size-4" />,
          content: (
            <LaunchTab
              account={account}
              supportsWebAccess={supportsWebAccess}
              webAccessUnavailableReason={webAccessUnavailableReason}
              hosts={hosts}
            />
          )
        }
      ]}
    />
  );
};
