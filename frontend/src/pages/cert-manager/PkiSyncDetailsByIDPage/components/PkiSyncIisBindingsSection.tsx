import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@app/components/v3";
import { PkiSync, TPkiSync } from "@app/hooks/api/pkiSyncs";

type Props = {
  pkiSync: TPkiSync;
};

export const PkiSyncIisBindingsSection = ({ pkiSync }: Props) => {
  if (pkiSync.destination !== PkiSync.WindowsCertificateStore) return null;
  const bindings = pkiSync.syncOptions.iisBindings ?? [];
  if (!bindings.length) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>IIS 绑定</CardTitle>
        <CardDescription>此同步用于提供其证书的 HTTPS 绑定。</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>站点</TableHead>
              <TableHead>IP 地址</TableHead>
              <TableHead>端口</TableHead>
              <TableHead className="w-full">主机名</TableHead>
              <TableHead>SNI</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {bindings.map((binding) => (
              <TableRow
                key={`${binding.siteName}-${binding.ipAddress}-${binding.port}-${binding.hostname}`}
              >
                <TableCell>
                  <div className="w-max max-w-64 wrap-anywhere whitespace-normal">
                    {binding.siteName}
                  </div>
                </TableCell>
                <TableCell className="font-mono">{binding.ipAddress}</TableCell>
                <TableCell className="font-mono">{binding.port}</TableCell>
                <TableCell>
                  <div className="w-max max-w-md wrap-anywhere whitespace-normal">
                    {binding.hostname || <span className="text-muted">任意主机名</span>}
                  </div>
                </TableCell>
                <TableCell>{binding.sni ? "于" : "关闭"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
};
