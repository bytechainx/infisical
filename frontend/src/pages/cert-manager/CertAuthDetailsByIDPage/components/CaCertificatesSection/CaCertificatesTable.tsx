import { subject } from "@casl/ability";
import * as x509 from "@peculiar/x509";
import { format } from "date-fns";
import FileSaver from "file-saver";
import { EllipsisIcon } from "lucide-react";

import { ProjectPermissionCan } from "@app/components/permissions";
import {
  Badge,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  IconButton,
  Loader,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@app/components/v3";
import { ProjectPermissionCertificateAuthorityActions, ProjectPermissionSub } from "@app/context";
import { useGetCaCerts } from "@app/hooks/api";

type Props = {
  caId: string;
  caName: string;
};

export const CaCertificatesTable = ({ caId, caName }: Props) => {
  const { data: caCerts, isPending } = useGetCaCerts(caId);

  const downloadTxtFile = (filename: string, content: string) => {
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    FileSaver.saveAs(blob, filename);
  };

  if (isPending) {
    return (
      <div className="flex h-40 w-full items-center justify-center">
        <Loader />
      </div>
    );
  }

  if (!caCerts?.length) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyTitle>此 CA 未安装任何 CA 证书</EmptyTitle>
          <EmptyDescription>安装 CA 证书以开始使用</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>CA 证书 #</TableHead>
          <TableHead>有效期自</TableHead>
          <TableHead>有效期至</TableHead>
          <TableHead className="w-5" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {caCerts.map((caCert, index) => {
          const isLastItem = index === caCerts.length - 1;
          const caCertObj = new x509.X509Certificate(caCert.certificate);
          return (
            <TableRow key={`ca-cert=${caCert.serialNumber}`}>
              <TableCell>
                <div className="flex items-center gap-x-2">
                  CA 证书 {caCert.version}
                  {isLastItem && <Badge variant="info">当前</Badge>}
                </div>
              </TableCell>
              <TableCell>{format(new Date(caCertObj.notBefore), "yyyy-MM-dd")}</TableCell>
              <TableCell>{format(new Date(caCertObj.notAfter), "yyyy-MM-dd")}</TableCell>
              <TableCell>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <IconButton variant="ghost" size="xs">
                      <EllipsisIcon />
                    </IconButton>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <ProjectPermissionCan
                      I={ProjectPermissionCertificateAuthorityActions.Read}
                      a={subject(ProjectPermissionSub.CertificateAuthorities, {
                        name: caName
                      })}
                    >
                      {(isAllowed) => (
                        <DropdownMenuItem
                          isDisabled={!isAllowed}
                          onClick={(e) => {
                            e.stopPropagation();
                            downloadTxtFile("cert.pem", caCert.certificate);
                          }}
                        >
                          下载 CA 证书
                        </DropdownMenuItem>
                      )}
                    </ProjectPermissionCan>
                    <ProjectPermissionCan
                      I={ProjectPermissionCertificateAuthorityActions.Read}
                      a={subject(ProjectPermissionSub.CertificateAuthorities, {
                        name: caName
                      })}
                    >
                      {(isAllowed) => (
                        <DropdownMenuItem
                          isDisabled={!isAllowed}
                          onClick={(e) => {
                            e.stopPropagation();
                            downloadTxtFile("chain.pem", caCert.certificateChain);
                          }}
                        >
                          下载 CA 证书链
                        </DropdownMenuItem>
                      )}
                    </ProjectPermissionCan>
                  </DropdownMenuContent>
                </DropdownMenu>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
};
