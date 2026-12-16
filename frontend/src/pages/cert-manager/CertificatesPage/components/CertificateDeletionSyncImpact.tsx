import { AlertTriangleIcon, InfoIcon } from "lucide-react";

import {
  Alert,
  AlertTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableHeadLabel,
  TableRow,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { PKI_SYNC_MAP } from "@app/helpers/pkiSyncs";
import { TPkiSync } from "@app/hooks/api/pkiSyncs/types";

import { isRemovedFromSyncDestination } from "./CertificatesTable.utils";

type Props = {
  holdingSyncs: TPkiSync[];
};

export const CertificateDeletionSyncImpact = ({ holdingSyncs }: Props) => {
  if (!holdingSyncs.length) return null;

  return (
    <div className="mt-4 w-full">
      <Alert className="mb-4" variant="warning">
        <AlertTriangleIcon className="size-4" />
        <AlertTitle>以下证书同步将受此更改影响</AlertTitle>
      </Alert>
      <Table containerClassName="max-h-64 overflow-y-auto">
        <TableHeader>
          <TableRow>
            <TableHead className="w-2/5">证书同步</TableHead>
            <TableHead className="w-2/5">目标</TableHead>
            <TableHead className="w-1/5">
              <TableHeadLabel
                trailing={
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <InfoIcon className="size-3" />
                    </TooltipTrigger>
                    <TooltipContent className="max-w-xs">
                      开启时，同步会将此证书从其目标位置删除。
                    </TooltipContent>
                  </Tooltip>
                }
              >
                移除
              </TableHeadLabel>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {holdingSyncs.map((sync) => (
            <TableRow key={sync.id}>
              <TableCell isTruncatable>{sync.name}</TableCell>
              <TableCell isTruncatable>{PKI_SYNC_MAP[sync.destination].name}</TableCell>
              <TableCell>{isRemovedFromSyncDestination(sync) ? "于" : "关闭"}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
};
