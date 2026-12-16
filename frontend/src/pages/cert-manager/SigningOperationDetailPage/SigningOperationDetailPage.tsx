import { Link, useParams } from "@tanstack/react-router";
import { format } from "date-fns";
import { ChevronLeftIcon, FileSignatureIcon, HardDriveIcon, UserIcon } from "lucide-react";

import { PageTitle } from "@app/components/PageTitle";
import {
  Badge,
  Card,
  CardContent,
  CopyButton,
  Detail,
  DetailGroup,
  DetailGroupHeader,
  DetailLabel,
  DetailValue,
  Empty,
  EmptyDescription,
  EmptyTitle,
  PageLoader
} from "@app/components/v3";
import { useOrganization } from "@app/context";
import {
  getSigningOperationStatusBadgeVariant,
  SigningActorType,
  signingAlgorithmLabels,
  signingOperationStatusLabels,
  useGetSigningOperation
} from "@app/hooks/api/signers";

const ROUTE_ID =
  "/_authenticate/_inject-org-details/_org-layout/organizations/$orgId/cert-manager/_cert-manager-layout/code-signing/$signerId/operations/$operationId" as const;

const MonoValue = ({ value }: { value: string }) => (
  <DetailValue className="flex items-center gap-2 font-mono text-xs break-all">
    {value}
    <CopyButton value={value} ariaLabel="Copy value" />
  </DetailValue>
);

export const SigningOperationDetailPage = () => {
  const { signerId, operationId } = useParams({ from: ROUTE_ID });
  const { currentOrg } = useOrganization();
  const { data, isPending } = useGetSigningOperation(signerId, operationId);

  if (isPending)
    return (
      <>
        <PageTitle title="签名操作" />
        <PageLoader />
      </>
    );

  if (!data) {
    return (
      <>
        <PageTitle title="签名操作" />
        <div className="mx-auto flex max-w-4xl flex-col px-6 py-6">
          <Empty className="border border-solid">
            <EmptyTitle>未找到签名操作</EmptyTitle>
            <EmptyDescription>
              此操作可能属于其他签名者，或者您无权访问它。
            </EmptyDescription>
          </Empty>
        </div>
      </>
    );
  }

  const { operation, signerName } = data;
  const metadata = operation.clientMetadata;

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-y-4 px-6 py-6">
      <PageTitle title={signerName ? `签名操作：${signerName}` : "签名操作"} />

      <Link
        to="/organizations/$orgId/cert-manager/code-signing/$signerId"
        params={{ orgId: currentOrg.id, signerId }}
        search={{ selectedTab: "overview" }}
        className="flex w-fit items-center gap-1 text-sm text-muted transition-colors hover:text-foreground"
      >
        <ChevronLeftIcon className="size-4" />
        返回 {signerName}
      </Link>

      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-md bg-surface-raised text-muted">
          <FileSignatureIcon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-normal text-foreground">签名操作</h1>
            <Badge variant={getSigningOperationStatusBadgeVariant(operation.status)}>
              {signingOperationStatusLabels[operation.status] ?? operation.status}
            </Badge>
          </div>
          <p className="text-sm text-muted">
            {format(new Date(operation.createdAt), "MMM d, yyyy 'at' HH:mm:ss")} · {signerName}
          </p>
        </div>
      </div>

      <Card>
        <CardContent>
          <DetailGroup>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Detail>
                <DetailLabel>算法</DetailLabel>
                <DetailValue>
                  {signingAlgorithmLabels[operation.signingAlgorithm] ?? operation.signingAlgorithm}
                </DetailValue>
              </Detail>
              <Detail>
                <DetailLabel>参与者</DetailLabel>
                <DetailValue className="flex items-center gap-1.5">
                  {operation.actorType === SigningActorType.User ? (
                    <UserIcon className="size-3.5 text-muted" />
                  ) : (
                    <HardDriveIcon className="size-3.5 text-muted" />
                  )}
                  {operation.actorName ?? operation.actorId}
                </DetailValue>
              </Detail>
            </div>
            <Detail>
              <DetailLabel>数据哈希</DetailLabel>
              <MonoValue value={operation.dataHash} />
            </Detail>
            {operation.errorMessage && (
              <Detail>
                <DetailLabel>错误</DetailLabel>
                <DetailValue className="text-danger">{operation.errorMessage}</DetailValue>
              </Detail>
            )}

            {metadata && Object.values(metadata).some(Boolean) && (
              <>
                <DetailGroupHeader className="mt-2 border-t border-border pt-4">
                  客户端上下文
                </DetailGroupHeader>
                {metadata.command && (
                  <Detail>
                    <DetailLabel>命令</DetailLabel>
                    <MonoValue value={metadata.command} />
                  </Detail>
                )}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {metadata.tool && (
                    <Detail>
                      <DetailLabel>签名应用</DetailLabel>
                      <DetailValue>{metadata.tool}</DetailValue>
                    </Detail>
                  )}
                  {metadata.hostname && (
                    <Detail>
                      <DetailLabel>主机名</DetailLabel>
                      <DetailValue>{metadata.hostname}</DetailValue>
                    </Detail>
                  )}
                  {metadata.osUsername && (
                    <Detail>
                      <DetailLabel>OS 用户名</DetailLabel>
                      <DetailValue>{metadata.osUsername}</DetailValue>
                    </Detail>
                  )}
                  {metadata.sourceIp && (
                    <Detail>
                      <DetailLabel>IP 地址</DetailLabel>
                      <DetailValue>{metadata.sourceIp}</DetailValue>
                    </Detail>
                  )}
                </div>
                {metadata.signingApplicationHash && (
                  <Detail>
                    <DetailLabel>签名应用校验和</DetailLabel>
                    <MonoValue value={metadata.signingApplicationHash} />
                  </Detail>
                )}
              </>
            )}
          </DetailGroup>
        </CardContent>
      </Card>
    </div>
  );
};
