import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { formatDistanceToNow } from "date-fns";
import { ExternalLinkIcon } from "lucide-react";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
  Skeleton
} from "@app/components/v3";
import { useOrganization } from "@app/context";
import {
  TRelayConnectedGateway,
  useGetRelayConnectedGateways
} from "@app/hooks/api/relays/queries";

type StatusGroup = "healthy" | "unreachable" | "unregistered";

const classifyGateway = (g: TRelayConnectedGateway): StatusGroup => {
  if (!g.heartbeat) return "unregistered";
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
  if (new Date(g.heartbeat) > oneHourAgo) return "healthy";
  return "unreachable";
};

const STATUS_CONFIG: Record<
  StatusGroup,
  { label: string; variant: "success" | "danger" | "warning" }
> = {
  healthy: { label: "健康", variant: "success" },
  unreachable: { label: "不可达", variant: "danger" },
  unregistered: { label: "未注册", variant: "warning" }
};

const STATUS_ORDER: StatusGroup[] = ["healthy", "unreachable", "unregistered"];

const gatewaySubtitle = (g: TRelayConnectedGateway) => {
  const parts: string[] = [];
  parts.push(`Created ${formatDistanceToNow(new Date(g.createdAt), { addSuffix: true })}`);
  if (g.heartbeat) {
    parts.push(`Last seen ${formatDistanceToNow(new Date(g.heartbeat), { addSuffix: true })}`);
  }
  return parts.join(" · ");
};

export const RelayConnectedGatewaysSection = ({ relayId }: { relayId: string }) => {
  const { currentOrg } = useOrganization();
  const { data: gateways, isPending } = useGetRelayConnectedGateways(relayId);

  const grouped = useMemo(() => {
    if (!gateways) return {};
    return gateways.reduce<Partial<Record<StatusGroup, TRelayConnectedGateway[]>>>((groups, g) => {
      const status = classifyGateway(g);
      return { ...groups, [status]: [...(groups[status] || []), g] };
    }, {});
  }, [gateways]);

  const total = gateways?.length ?? 0;

  return (
    <Card className="min-w-0" aria-labelledby="relay-connected-gateways-title">
      <CardHeader>
        <CardTitle>
          <h2 id="relay-connected-gateways-title">已连接的网关</h2>
        </CardTitle>
        <CardDescription>当前通过此中继路由的网关</CardDescription>
      </CardHeader>
      <CardContent>
        {isPending && (
          <div className="space-y-2" aria-label="正在加载已连接的网关">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        )}
        {!isPending && total === 0 && (
          <Empty className="border">
            <EmptyHeader>
              <EmptyTitle>暂无已连接的网关</EmptyTitle>
              <EmptyDescription>
                通过此中继路由的网关将显示在此处。
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
        {!isPending && total > 0 && (
          <Accordion type="multiple">
            {STATUS_ORDER.map((status) => {
              const items = grouped[status];
              if (!items || items.length === 0) return null;
              const { label, variant } = STATUS_CONFIG[status];
              return (
                <AccordionItem value={status} key={status}>
                  <AccordionTrigger>
                    <span className="flex-1">{label}</span>
                    <Badge variant={variant}>{items.length}</Badge>
                  </AccordionTrigger>
                  <AccordionContent className="group-data-[variant=default]/accordion:p-3">
                    <ItemGroup>
                      {items.map((g) => (
                        <Item asChild variant="outline" size="xs" key={g.id}>
                          <Link
                            to="/organizations/$orgId/networking/gateways/$gatewayId"
                            params={{ orgId: currentOrg.id, gatewayId: g.id }}
                          >
                            <ItemContent>
                              <ItemTitle>{g.name}</ItemTitle>
                              <ItemDescription className="text-muted">
                                {gatewaySubtitle(g)}
                              </ItemDescription>
                            </ItemContent>
                            <ExternalLinkIcon className="size-3.5 text-muted" />
                          </Link>
                        </Item>
                      ))}
                    </ItemGroup>
                  </AccordionContent>
                </AccordionItem>
              );
            })}
          </Accordion>
        )}
      </CardContent>
    </Card>
  );
};
