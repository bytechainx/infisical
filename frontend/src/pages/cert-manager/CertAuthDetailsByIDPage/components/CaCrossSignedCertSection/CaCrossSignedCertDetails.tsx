import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  CopyButton,
  Detail,
  DetailGroup,
  DetailLabel,
  DetailValue
} from "@app/components/v3";
import { TCaCrossSignedCertificate } from "@app/hooks/api/ca/types";

import {
  formatCertificateDate,
  getCrossSignedCertStatus,
  TCrossSignedCertSummary
} from "./crossSignedCertUtils";

type Props = {
  crossSignedCert: TCaCrossSignedCertificate;
  summary: TCrossSignedCertSummary;
};

export const CaCrossSignedCertDetails = ({ crossSignedCert, summary }: Props) => {
  const status = getCrossSignedCertStatus(summary);

  return (
    <div className="flex flex-col gap-4">
      {status.alert && (
        <Alert variant={status.variant}>
          <status.Icon />
          <AlertTitle>{status.alert.title}</AlertTitle>
          <AlertDescription>{status.alert.body}</AlertDescription>
        </Alert>
      )}
      <DetailGroup>
        <div className="grid grid-cols-2 gap-4">
          <DetailGroup>
            <Detail>
              <DetailLabel>签名者</DetailLabel>
              <DetailValue className="break-words">{summary.issuerName}</DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>有效期自</DetailLabel>
              <DetailValue>{formatCertificateDate(summary.notBefore)}</DetailValue>
            </Detail>
          </DetailGroup>
          <DetailGroup>
            <Detail>
              <DetailLabel>状态</DetailLabel>
              <DetailValue>
                <Badge variant={status.variant}>
                  <status.Icon />
                  {status.label}
                </Badge>
              </DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>有效期至</DetailLabel>
              <DetailValue>{formatCertificateDate(summary.notAfter)}</DetailValue>
            </Detail>
          </DetailGroup>
        </div>
        <Detail>
          <DetailLabel>序列号</DetailLabel>
          <DetailValue className="flex items-center gap-2 font-mono text-xs break-all">
            {crossSignedCert.serialNumber.toUpperCase()}
            <CopyButton
              value={crossSignedCert.serialNumber.toUpperCase()}
              ariaLabel="Copy serial number"
            />
          </DetailValue>
        </Detail>
        {summary.chainRootName && (
          <Detail>
            <DetailLabel>证书链根</DetailLabel>
            <DetailValue>{summary.chainRootName}</DetailValue>
          </Detail>
        )}
      </DetailGroup>
    </div>
  );
};
