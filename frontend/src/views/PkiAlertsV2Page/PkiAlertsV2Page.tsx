import { useState } from "react";
import { SearchIcon } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  ConfirmationAlertDialog,
  Empty,
  EmptyHeader,
  EmptyTitle,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  Pagination,
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeletonRows
} from "@app/components/v3";
import { useDebounce } from "@app/hooks";
import { useDeletePkiAlertV2, useGetPkiAlertsV2 } from "@app/hooks/api/pkiAlertsV2";

import { PkiAlertV2Row } from "./components/PkiAlertV2Row";
import { ViewPkiAlertV2Modal } from "./components/ViewPkiAlertV2Modal";

interface Props {
  hideContainer?: boolean;
}

export const PkiAlertsV2Page = ({ hideContainer = false }: Props) => {
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search, 500);

  const [viewModal, setViewModal] = useState<{ isOpen: boolean; alertId?: string }>({
    isOpen: false
  });
  const [deleteModal, setDeleteModal] = useState<{
    isOpen: boolean;
    alertId?: string;
    name?: string;
  }>({
    isOpen: false
  });

  const { data: alertsData, isLoading } = useGetPkiAlertsV2({
    search: debouncedSearch || undefined,
    limit: perPage,
    offset: (page - 1) * perPage
  });

  const { mutateAsync: deletePkiAlert } = useDeletePkiAlertV2();

  const handleDeleteAlert = async () => {
    if (!deleteModal.alertId) return;

    try {
      await deletePkiAlert({ alertId: deleteModal.alertId });
      setDeleteModal({ isOpen: false });
      createNotification({
        text: "PKI 告警已成功删除",
        type: "success"
      });
    } catch {
      createNotification({
        text: "删除 PKI 告警失败",
        type: "error"
      });
    }
  };

  const totalPages = Math.ceil((alertsData?.total || 0) / perPage);

  return (
    <div className={hideContainer ? "" : "mx-auto max-w-8xl"}>
      <Card>
        <CardHeader>
          <CardTitle>
            证书告警 <Badge variant="neutral">旧版</Badge>
          </CardTitle>
          <CardDescription>
            旧版告警仅支持查看或删除。请在应用的“设置”选项卡中，或在证书管理的“设置 &amp;gt; 告警”下为全部内容创建新告警。
          </CardDescription>
          <InputGroup>
            <InputGroupAddon>
              <SearchIcon />
            </InputGroupAddon>
            <InputGroupInput
              aria-label="搜索告警"
              placeholder="搜索告警..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </InputGroup>
        </CardHeader>
        <CardContent>
          {!isLoading && !alertsData?.alerts?.length ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>
                  {search
                    ? "未找到匹配搜索条件的告警。"
                    : "尚未配置 PKI 告警。"}
                </EmptyTitle>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>名称</TableHead>
                  <TableHead>事件类型</TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead>提前告警</TableHead>
                  <TableHead>上次运行</TableHead>
                  <TableHead className="text-right">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableSkeletonRows columns={6} rows={5} />
                ) : (
                  alertsData?.alerts.map((alert) => (
                    <PkiAlertV2Row
                      key={alert.id}
                      alert={alert}
                      onView={() => setViewModal({ isOpen: true, alertId: alert.id })}
                      onDelete={() =>
                        setDeleteModal({ isOpen: true, alertId: alert.id, name: alert.name })
                      }
                    />
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
        {totalPages > 1 && (
          <CardFooter>
            <Pagination
              count={alertsData?.total || 0}
              page={page}
              onChangePage={setPage}
              perPage={perPage}
              onChangePerPage={setPerPage}
            />
          </CardFooter>
        )}
      </Card>
      <ViewPkiAlertV2Modal
        isOpen={viewModal.isOpen}
        onOpenChange={(isOpen) => setViewModal({ isOpen, alertId: undefined })}
        alertId={viewModal.alertId}
      />
      <ConfirmationAlertDialog
        isOpen={deleteModal.isOpen}
        description="此操作不可逆。"
        confirmKey="delete"
        title={`删除 PKI 告警“${deleteModal.name}”`}
        onOpenChange={(isOpen) => setDeleteModal({ isOpen, alertId: undefined, name: undefined })}
        onConfirm={handleDeleteAlert}
      />
    </div>
  );
};
