import { Badge, Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { TPkiSync } from "@app/hooks/api/pkiSyncs";

type ListenerConfig = {
  listenerArn: string;
  port: number;
  protocol: string;
};

type Props = {
  pkiSync: TPkiSync;
};

const getLoadBalancerName = (loadBalancerArn: string): string => {
  const parts = loadBalancerArn.split("/");
  if (parts.length >= 3) {
    return parts[2];
  }
  return loadBalancerArn;
};

export const AwsElasticLoadBalancerPkiSyncDestinationSection = ({ pkiSync }: Props) => {
  const destinationConfig = pkiSync.destinationConfig as
    | {
        region?: string;
        loadBalancerArn?: string;
        listeners?: ListenerConfig[];
      }
    | undefined;

  const region = destinationConfig?.region;
  const loadBalancerArn = destinationConfig?.loadBalancerArn;
  const listeners = destinationConfig?.listeners || [];

  return (
    <>
      <Detail>
        <DetailLabel>AWS 区域</DetailLabel>
        <DetailValue>{region || "未指定"}</DetailValue>
      </Detail>
      <Detail>
        <DetailLabel>负载均衡器</DetailLabel>
        <DetailValue>
          {loadBalancerArn ? getLoadBalancerName(loadBalancerArn) : "未指定"}
        </DetailValue>
      </Detail>
      <Detail>
        <DetailLabel>监听器</DetailLabel>
        <DetailValue>
          {listeners.length === 0 ? (
            <span className="text-muted">未配置监听器</span>
          ) : (
            <div className="flex flex-wrap gap-1">
              {listeners.map((listener) => (
                <Badge key={listener.listenerArn} variant="neutral">
                  {listener.protocol}:{listener.port}
                </Badge>
              ))}
            </div>
          )}
        </DetailValue>
      </Detail>
    </>
  );
};
