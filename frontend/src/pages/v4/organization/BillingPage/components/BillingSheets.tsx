import type { ReactNode } from "react";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Detail, DetailLabel, DetailValue } from "@infisical/cipher/ui/detail";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Stack } from "@infisical/cipher/ui/layout";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from "@infisical/cipher/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@infisical/cipher/ui/table";

import type { BillingOverview } from "@app/hooks/api/billing/types";

import { fmtMoneyCents, formatAddressLines, taxTypeLabel } from "../billing-format";

import styles from "./billing.module.css";

const BillingSheet = ({
  isOpen,
  onOpenChange,
  title,
  description,
  action,
  children
}: {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  title: string;
  description: string;
  action?: ReactNode;
  children: ReactNode;
}) => (
  <Sheet open={isOpen} onOpenChange={onOpenChange}>
    <SheetContent>
      <SheetHeader>
        <SheetTitle>{title}</SheetTitle>
        <SheetDescription>{description}</SheetDescription>
      </SheetHeader>
      <SheetBody>{children}</SheetBody>
      {action && <SheetFooter>{action}</SheetFooter>}
    </SheetContent>
  </Sheet>
);

const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <Detail>
    <DetailLabel>{label}</DetailLabel>
    <DetailValue>{children}</DetailValue>
  </Detail>
);

type SheetProps = {
  overview: BillingOverview;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

export const PaymentSheet = ({
  overview,
  isOpen,
  onOpenChange,
  canManage,
  onUpdate
}: SheetProps & { canManage: boolean; onUpdate: () => void }) => (
  <BillingSheet
    isOpen={isOpen}
    onOpenChange={onOpenChange}
    title="付款方式"
    description="用于支付订阅和用量费用的银行卡。"
    action={
      canManage && (
        <Button iconRight="external" onClick={onUpdate}>
          {overview.payment ? "更新付款方式" : "添加付款方式"}
        </Button>
      )
    }
  >
    {overview.payment ? (
      <Stack gap={16}>
        <Field label="银行卡">
          {overview.payment.brand.toUpperCase()} 结尾为 {overview.payment.last4}
        </Field>
        <Field label="到期">
          {String(overview.payment.expMonth).padStart(2, "0")} /{" "}
          {String(overview.payment.expYear).slice(-2)}
        </Field>
      </Stack>
    ) : (
      <EmptyState
        size="sm"
        icon="lock"
        title="暂无付款方式"
        description="您尚未添加付款方式。"
      />
    )}
  </BillingSheet>
);

export const DetailsSheet = ({
  overview,
  isOpen,
  onOpenChange,
  canManage,
  onEdit
}: SheetProps & { canManage: boolean; onEdit: () => void }) => {
  const details = overview.billingDetails;
  const addressLines = formatAddressLines(details?.address ?? null);
  const none = <span className={styles.secondary}>无</span>;

  return (
    <BillingSheet
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title="账单详情"
      description="发票上显示的名称、电子邮件和地址。"
      action={
        canManage && (
          <Button iconRight="external" onClick={onEdit}>
            编辑账单详情
          </Button>
        )
      }
    >
      {details ? (
        <Stack gap={16}>
          <Field label="账单名称">{details.name || none}</Field>
          <Field label="账单邮箱">{details.email || none}</Field>
          {addressLines.length > 0 && (
            <Field label="账单地址">
              {addressLines.map((line) => (
                <div key={line}>{line}</div>
              ))}
            </Field>
          )}
          {details.taxIds.length > 0 && (
            <Field label="税号">
              {details.taxIds.map((taxId) => (
                <div key={`${taxId.type}-${taxId.value}`}>
                  {taxId.value}{" "}
                  <span className={styles.secondary}>({taxTypeLabel(taxId.type)})</span>
                </div>
              ))}
            </Field>
          )}
        </Stack>
      ) : (
        <EmptyState
          size="sm"
          title="暂无账单详情"
          description="添加后，您的账单名称、邮箱和地址将显示在此处。"
        />
      )}
    </BillingSheet>
  );
};

export const InvoicesSheet = ({ overview, isOpen, onOpenChange }: SheetProps) => (
  <BillingSheet
    isOpen={isOpen}
    onOpenChange={onOpenChange}
    title="发票"
    description="为此组织开具的所有发票。"
  >
    {overview.invoices.length === 0 ? (
      <EmptyState
        size="sm"
        icon="file"
        title="暂无发票"
        description="您的首张账单将在下个账单日之后生成。"
      />
    ) : (
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>日期</TableHead>
            <TableHead>金额</TableHead>
            <TableHead>状态</TableHead>
            <TableHead>
              <span className={styles.truncate}>发票</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {overview.invoices.map((inv) => {
            let status = <Badge tone="bad">未支付</Badge>;
            if (inv.amount < 0) status = <Badge tone="soft">额度</Badge>;
            else if (inv.paid) status = <Badge tone="ok">已支付</Badge>;
            return (
              <TableRow key={inv.id}>
                <TableCell>{inv.date}</TableCell>
                <TableCell className={styles.numeric}>{fmtMoneyCents(inv.amount)}</TableCell>
                <TableCell>{status}</TableCell>
                <TableCell>
                  {inv.pdfUrl ? (
                    <a href={inv.pdfUrl} target="_blank" rel="noopener noreferrer">
                      PDF
                    </a>
                  ) : (
                    <span className={styles.secondary}>无</span>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    )}
  </BillingSheet>
);
