import { Grid } from "@infisical/cipher/ui/layout";
import { StatCard } from "@infisical/cipher/ui/stat-card";

import type { TOrgSecretsSummary } from "@app/hooks/api/secretInsights/types";

export const SummaryCards = ({ summary }: { summary?: TOrgSecretsSummary }) => (
  <Grid gap={16} columns={3}>
    <StatCard
      label="正在使用的动态密钥"
      icon="clock"
      tone="warn"
      loading={!summary}
      value={summary?.activeLeases.toLocaleString() ?? ""}
      note="Active leases currently issued across all projects"
    />
    <StatCard
      label="用户"
      icon="users"
      tone="info"
      loading={!summary}
      value={summary?.users.toLocaleString() ?? ""}
      note="Members with access to Secrets Management projects"
    />
    <StatCard
      label="机器身份"
      icon="machine"
      tone="info"
      loading={!summary}
      value={summary?.identities.toLocaleString() ?? ""}
      note="Identities with access to Secrets Management projects"
    />
  </Grid>
);
