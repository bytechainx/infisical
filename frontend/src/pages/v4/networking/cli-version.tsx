import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { SmallText, StatusText } from "@infisical/cipher/ui/text";
import { Tooltip } from "@infisical/cipher/ui/tooltip";
import { format } from "date-fns";

import type { TGatewayV2 } from "@app/hooks/api/gateways-v2/types";
import { formatGatewayCliVersion } from "@app/hooks/api/gateways-v2/utils";

import { Dash } from "../access/org/detail-parts";
import { Muted } from "../access/ui";
import { isGatewayRegistered } from "./health";
import { Hint, HintCard } from "./hint-card";

const GATEWAY_UPDATE_DOCS =
  "https://infisical.com/docs/documentation/platform/gateways/gateway-deployment#update-a-gateway";

const OLDEST_REPORTING_VERSION = "Older than v0.43.131";

export const gatewayCliVersionText = (gateway: TGatewayV2) => {
  if (!gateway.cliVersionReportedAt) return "";
  return gateway.cliVersion
    ? formatGatewayCliVersion(gateway.cliVersion)
    : OLDEST_REPORTING_VERSION;
};

const reportedAtText = (reportedAt: string) =>
  `Reported by the gateway on ${format(new Date(reportedAt), "PPpp")}.`;

const ReportedCliVersion = ({ gateway }: { gateway: TGatewayV2 }) => {
  if (gateway.cliVersionReportedAt && gateway.cliVersion)
    return (
      <Tooltip content={reportedAtText(gateway.cliVersionReportedAt)}>
        <span>{formatGatewayCliVersion(gateway.cliVersion)}</span>
      </Tooltip>
    );
  if (gateway.cliVersionReportedAt)
    return (
      <Tooltip content="此网关运行的 Infisical CLI 版本不会上报其版本号。请升级至 v0.43.131 或更高版本以在此处查看确切版本。">
        <span>
          <Muted>{OLDEST_REPORTING_VERSION}</Muted>
        </span>
      </Tooltip>
    );
  if (!isGatewayRegistered(gateway)) return <Dash />;
  return (
    <Tooltip content="网关尚未上报其 Infisical CLI 版本。">
      <span>
        <Dash />
      </span>
    </Tooltip>
  );
};

export const GatewayCliVersion = ({ gateway }: { gateway: TGatewayV2 }) => {
  if (!gateway.recommendedCliVersion) return <ReportedCliVersion gateway={gateway} />;
  return (
    <HintCard
      align="center"
      trigger={
        <StatusText tone="warn" icon="alert">
          <Hint>{gatewayCliVersionText(gateway)}</Hint>
        </StatusText>
      }
    >
      <Stack gap={4}>
        <Inline gap={4} align="center" wrap={false}>
          <StatusText tone="warn" icon="alert" size="md">
            建议更新
          </StatusText>
          <DocumentationLink href={GATEWAY_UPDATE_DOCS} subject="updating a gateway" />
        </Inline>
        <SmallText muted>
          {`将此网关更新至 Infisical CLI ${formatGatewayCliVersion(gateway.recommendedCliVersion)}。`}
        </SmallText>
      </Stack>
    </HintCard>
  );
};
