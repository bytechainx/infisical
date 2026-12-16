/* eslint-disable no-nested-ternary */
import { ReactNode } from "react";
import { format } from "date-fns";

import { truncateSerialNumber } from "@app/components/utilities/serialNumberUtils";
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
  RowLink,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@app/components/v3";
import { useProject } from "@app/context";
import { getInstancePinningLink } from "@app/helpers/project";
import { TPkiInstallationCert } from "@app/hooks/api";

import { getCertValidUntilBadgeDetails } from "../../CertificatesPage/components/CertificatesTable.utils";

type Props = {
  certificates: TPkiInstallationCert[];
  emptyState?: ReactNode;
};

export const InstallationCertificatesSection = ({ certificates, emptyState }: Props) => {
  const { currentProject } = useProject();

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle>已发现的证书</CardTitle>
        <CardDescription>在此安装实例上发现的证书</CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        {certificates.length === 0 && emptyState ? (
          emptyState
        ) : certificates.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>此安装中未找到任何证书</EmptyTitle>
              <EmptyDescription>运行扫描以发现证书</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>SAN / CN</TableHead>
                <TableHead>状态</TableHead>
                <TableHead>序列号</TableHead>
                <TableHead>到期</TableHead>
                <TableHead>上次在线</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {certificates.map((cert) => {
                const expiryDetails = cert.notAfter
                  ? getCertValidUntilBadgeDetails(cert.notAfter)
                  : null;

                return (
                  <TableRow key={cert.id} linked>
                    <TableCell>
                      <RowLink
                        {...getInstancePinningLink(
                          currentProject.orgId,
                          currentProject,
                          `certificates/${cert.certificateId}`
                        )!}
                      >
                        {cert.commonName || "N/A"}
                      </RowLink>
                    </TableCell>
                    <TableCell>
                      {cert.deletedAt && <Badge variant="neutral">已删除</Badge>}
                      {!cert.deletedAt && expiryDetails && (
                        <Badge variant={expiryDetails.variant}>{expiryDetails.label}</Badge>
                      )}
                      {!cert.deletedAt && !expiryDetails && (
                        <Badge variant="neutral">未知</Badge>
                      )}
                    </TableCell>
                    <TableCell isTruncatable>
                      {truncateSerialNumber(cert.serialNumber || "")}
                    </TableCell>
                    <TableCell>
                      {cert.notAfter ? format(new Date(cert.notAfter), "MMM dd, yyyy") : "-"}
                    </TableCell>
                    <TableCell>
                      {cert.lastSeenAt
                        ? format(new Date(cert.lastSeenAt), "MMM dd, yyyy HH:mm")
                        : "-"}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
};
