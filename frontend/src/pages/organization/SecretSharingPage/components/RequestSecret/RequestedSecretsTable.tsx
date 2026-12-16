import { useState } from "react";

import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  Pagination,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@app/components/v3";
import { useGetSecretRequests } from "@app/hooks/api/secretSharing";
import { UsePopUpState } from "@app/hooks/usePopUp";

import { RequestedSecretsRow } from "./RequestedSecretsRow";

type Props = {
  handlePopUpOpen: (
    popUpName: keyof UsePopUpState<["deleteSecretRequestConfirmation", "revealSecretRequestValue"]>,
    data: unknown
  ) => void;
};

export const RequestedSecretsTable = ({ handlePopUpOpen }: Props) => {
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const { isPending, isError, data } = useGetSecretRequests({
    offset: (page - 1) * perPage,
    limit: perPage
  });

  const hasSecrets = !isPending && data?.secrets && data.secrets.length > 0;

  return (
    <div>
      {(isPending || hasSecrets) && !isError && (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-1/4">名称</TableHead>
              <TableHead>访问类型</TableHead>
              <TableHead>创建时间</TableHead>
              <TableHead>到期时间</TableHead>
              <TableHead>状态</TableHead>
              <TableHead aria-label="按钮" className="w-5" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending &&
              Array.from({ length: 5 }).map((_, i) => (
                // eslint-disable-next-line react/no-array-index-key
                <TableRow key={`skeleton-${i}`}>
                  {Array.from({ length: 6 }).map((__, j) => (
                    // eslint-disable-next-line react/no-array-index-key
                    <TableCell key={`skeleton-cell-${j}`}>
                      <Skeleton className="h-4 w-full" />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            {hasSecrets &&
              data.secrets.map((row) => (
                <RequestedSecretsRow key={row.id} row={row} handlePopUpOpen={handlePopUpOpen} />
              ))}
          </TableBody>
        </Table>
      )}
      {hasSecrets && data.totalCount > perPage && (
        <Pagination
          count={data.totalCount}
          page={page}
          perPage={perPage}
          onChangePage={(newPage) => setPage(newPage)}
          onChangePerPage={(newPerPage) => {
            setPerPage(newPerPage);
            setPage(1);
          }}
        />
      )}
      {!isPending && isError && (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>无法加载密钥请求</EmptyTitle>
            <EmptyDescription>刷新页面后重试。</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
      {!isPending && !isError && !data?.secrets?.length && (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>暂无密钥请求</EmptyTitle>
            <EmptyDescription>
              创建一个链接，让他人可以安全地向您发送密钥。
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
    </div>
  );
};
