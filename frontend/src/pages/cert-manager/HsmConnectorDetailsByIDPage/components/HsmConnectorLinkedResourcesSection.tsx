import { useState } from "react";
import { format } from "date-fns";

import {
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
  Pagination,
  RowLink,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useOrganization, useProject } from "@app/context";
import { getInstancePinningLink } from "@app/helpers/project";
import { CaStatus } from "@app/hooks/api/ca/enums";
import { CertStatus } from "@app/hooks/api/certificates/enums";
import { useListHsmConnectorLinkedResources } from "@app/hooks/api/hsmConnectors";

type Props = { connectorId: string };

export const HsmConnectorLinkedResourcesSection = ({ connectorId }: Props) => {
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const { data, isPending } = useListHsmConnectorLinkedResources(connectorId, {
    offset: (page - 1) * perPage,
    limit: perPage
  });
  const linked = data?.certificates ?? [];
  const linkedCas = data?.certificateAuthorities ?? [];
  const totalCount = data?.totalCount ?? 0;
  const { currentProject } = useProject();
  const { currentOrg } = useOrganization();
  const canOpenCert = Boolean(currentProject?.id && currentOrg?.id);

  const handlePerPageChange = (newPerPage: number) => {
    setPerPage(newPerPage);
    setPage(1);
  };

  return (
    <Card className="w-full">
      <CardHeader className="border-b">
        <CardTitle>已关联资源</CardTitle>
        <CardDescription>
          将此 HSM 连接器用作密钥源的证书和证书颁发机构。只要存在上述任意项，便无法删除。请先重新签发或停用相关证书，并删除或迁移证书颁发机构。
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isPending && <Skeleton className="h-24" />}
        {!isPending && linked.length === 0 && linkedCas.length === 0 && (
          <Empty className="border border-solid">
            <EmptyHeader>
              <EmptyTitle>暂无关联资源</EmptyTitle>
              <EmptyDescription>
                当前没有证书或证书颁发机构使用此连接器。可以安全删除。
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
        {!isPending && linkedCas.length > 0 && (
          <div className="mb-6">
            <p className="mb-2 text-sm font-medium text-foreground-secondary">
              证书颁发机构
            </p>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>名称</TableHead>
                  <TableHead>类型</TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead>HSM 密钥标签</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {linkedCas.map((ca) => (
                  <TableRow key={ca.id}>
                    <TableCell className="font-medium">{ca.name}</TableCell>
                    <TableCell className="capitalize">{ca.type}</TableCell>
                    <TableCell>
                      <Badge variant={ca.status === CaStatus.ACTIVE ? "success" : "outline"}>
                        {ca.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-[14rem] font-mono text-xs">
                      {ca.hsmKeyLabel ? (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="block truncate">{ca.hsmKeyLabel}</span>
                          </TooltipTrigger>
                          <TooltipContent>{ca.hsmKeyLabel}</TooltipContent>
                        </Tooltip>
                      ) : (
                        "-"
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        {!isPending && linked.length > 0 && (
          <>
            {linkedCas.length > 0 && (
              <p className="mb-2 text-sm font-medium text-foreground-secondary">证书</p>
            )}
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>通用名称</TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead>HSM 密钥标签</TableHead>
                  <TableHead>到期</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {linked.map((c) => (
                  <TableRow key={c.id} className="hover:bg-surface-hover" linked={canOpenCert}>
                    <TableCell className="font-medium">
                      <RowLink
                        {...getInstancePinningLink(
                          currentProject.orgId,
                          currentProject,
                          `certificates/${c.id}`
                        )!}
                        search={{ fromHsmConnector: connectorId } as never}
                        disabled={!canOpenCert}
                      >
                        {c.commonName}
                      </RowLink>
                    </TableCell>
                    <TableCell>
                      <Badge variant={c.status === CertStatus.ACTIVE ? "success" : "outline"}>
                        {c.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-[14rem] font-mono text-xs">
                      {c.hsmKeyLabel ? (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="block truncate">{c.hsmKeyLabel}</span>
                          </TooltipTrigger>
                          <TooltipContent>{c.hsmKeyLabel}</TooltipContent>
                        </Tooltip>
                      ) : (
                        "-"
                      )}
                    </TableCell>
                    <TableCell>
                      {c.notAfter ? format(new Date(c.notAfter), "MMM d, yyyy") : "-"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination
              count={totalCount}
              page={page}
              perPage={perPage}
              onChangePage={setPage}
              onChangePerPage={handlePerPageChange}
            />
          </>
        )}
      </CardContent>
    </Card>
  );
};
