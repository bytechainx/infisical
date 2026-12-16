import { ReactNode } from "react";

import { DetailGroup, DetailGroupHeader } from "@app/components/v3";

type Props = {
  label: "参数" | "密钥映射" | "密码要求";
  children: ReactNode;
};

export const SecretRotationReviewSection = ({ label, children }: Props) => {
  return (
    <DetailGroup>
      <DetailGroupHeader className="border-b border-border pb-1">{label}</DetailGroupHeader>
      <div className="flex flex-wrap gap-x-8 gap-y-2">{children}</div>
    </DetailGroup>
  );
};
