import { TCertificate, TCertificateSource } from "@app/hooks/api/certificates/types";

import { getCertificateDisplayStatus, getCertSourceLabel } from "./CertificatesTable.utils";

const CSV_COLUMNS = [
  { key: "commonName", header: "通用名称" },
  { key: "altNames", header: "SANs" },
  { key: "serialNumber", header: "序列号" },
  { key: "status", header: "状态" },
  { key: "enrollmentType", header: "注册方式" },
  { key: "keyAlgorithm", header: "算法" },
  { key: "notBefore", header: "已签发" },
  { key: "notAfter", header: "到期" },
  { key: "caName", header: "CA" },
  { key: "profileName", header: "配置" },
  { key: "source", header: "来源" }
] as const;

const FORMULA_PREFIXES = ["=", "+", "-", "@", "\t", "\r"];

const escapeCSV = (value: string | null | undefined): string => {
  if (value === null || value === undefined) return "";
  const raw = String(value);
  // Quoting alone does not stop a spreadsheet from running a value such as a certificate's common name as a formula.
  const str = FORMULA_PREFIXES.some((prefix) => raw.startsWith(prefix)) ? `'${raw}` : raw;
  const needsQuoting =
    str.includes(",") || str.includes('"') || str.includes("\n") || str.includes("\r");
  if (needsQuoting) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

export const certificatesToCSV = (certificates: TCertificate[]): string => {
  const header = CSV_COLUMNS.map((col) => col.header).join(",");
  const rows = certificates.map((cert) =>
    CSV_COLUMNS.map((col) => {
      if (col.key === "source") {
        return escapeCSV(getCertSourceLabel((cert.source ?? null) as TCertificateSource));
      }
      if (col.key === "status") {
        return escapeCSV(getCertificateDisplayStatus(cert).label);
      }
      const value = cert[col.key as keyof TCertificate];
      if (value === null || value === undefined) return "";
      if (typeof value === "object") return escapeCSV(JSON.stringify(value));
      return escapeCSV(String(value));
    }).join(",")
  );
  return [header, ...rows].join("\n");
};

export const downloadCSV = (csv: string, filename: string) => {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};
