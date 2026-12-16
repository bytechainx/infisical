import { faDownload, faFileAlt } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

import { createNotification } from "@app/components/notifications";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from "@app/components/v3";
import { downloadFile } from "@app/helpers/download";
import { useGenerateUsageReport } from "@app/hooks/api/admin/mutation";

export const UsageReportSection = () => {
  const generateUsageReport = useGenerateUsageReport();

  const handleGenerateReport = async () => {
    const response = await generateUsageReport.mutateAsync();
    const { csvContent, filename } = response;

    downloadFile(csvContent, filename, "text/csv");

    createNotification({
      text: `已下载使用情况报告：“${filename}”`,
      type: "success"
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <FontAwesomeIcon icon={faFileAlt} />
          离线用量报告
        </CardTitle>
        <CardDescription>
          生成安全的使用报告，用于离线许可证合规与账单核验。
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button
          variant="neutral"
          onClick={handleGenerateReport}
          isPending={generateUsageReport.isPending}
        >
          <FontAwesomeIcon icon={faDownload} />
          生成报告
        </Button>
      </CardContent>
    </Card>
  );
};
