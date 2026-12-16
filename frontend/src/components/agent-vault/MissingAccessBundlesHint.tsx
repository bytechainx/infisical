import { Link } from "@tanstack/react-router";
import { PackageIcon } from "lucide-react";

import {
  Badge,
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
  ScrollableContent
} from "@app/components/v3";
import { useOrganization, useProject } from "@app/context";
import { TAgentVaultMissingAccessBundle } from "@app/hooks/api/agentVault/types";

type Props = {
  bundles: TAgentVaultMissingAccessBundle[];
  machineIdentityName: string;
  // Finishes "Sessions on behalf of ...", so it names who the sessions are for.
  onBehalfOf: string;
};

// An admin can leave bundles out of a delegation on purpose, so this informs rather than warns.
export const MissingAccessBundlesHint = ({ bundles, machineIdentityName, onBehalfOf }: Props) => {
  const { currentOrg } = useOrganization();
  const { projectId } = useProject();
  if (!bundles.length) return null;

  const label = `${bundles.length} ${bundles.length === 1 ? "bundle" : "bundles"} excluded`;

  return (
    <HoverCard openDelay={150} closeDelay={100}>
      <HoverCardTrigger asChild>
        <button
          type="button"
          className="inline-flex shrink-0 items-center gap-1 rounded-sm text-xs leading-4 text-muted outline-hidden hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <PackageIcon className="size-3" />
          <span className="underline decoration-dotted underline-offset-2">{label}</span>
        </button>
      </HoverCardTrigger>
      <HoverCardContent align="end">
        <div className="flex flex-col gap-2.5">
          <p className="text-xs text-muted">
            {`代表 ${onBehalfOf} 发起的会话无法使用这些访问包，因为尚未向“${machineIdentityName}”授予这些访问包。`}
          </p>
          {/* An all-members delegation can miss every bundle in a large org; scrolling keeps each one a link. The card
              portals outside the sheet, whose scroll lock would otherwise swallow the wheel. */}
          <ScrollableContent
            aria-label="已排除的访问包"
            edgeBehavior="fade"
            outline={false}
            maxHeight="12rem"
            className="overscroll-contain"
            contentClassName="flex flex-wrap gap-1.5"
            onWheel={(event) => event.stopPropagation()}
          >
            {bundles.map((bundle) => (
              <Badge key={bundle.id} variant="neutral" iconPosition="left" asChild>
                <Link
                  to="/organizations/$orgId/projects/agent-vault/$projectId/access-bundles/$accessBundleId"
                  params={{ orgId: currentOrg.id, projectId, accessBundleId: bundle.id }}
                >
                  <PackageIcon />
                  {bundle.name}
                </Link>
              </Badge>
            ))}
          </ScrollableContent>
          <p className="text-xs text-muted">
            {`如需包含，请在访问包的“管理访问权限”中将其授予“${machineIdentityName}”。`}
          </p>
        </div>
      </HoverCardContent>
    </HoverCard>
  );
};
