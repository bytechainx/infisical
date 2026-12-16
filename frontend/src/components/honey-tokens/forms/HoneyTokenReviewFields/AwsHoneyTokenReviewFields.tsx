import { useFormContext } from "react-hook-form";

import { Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { HoneyTokenType } from "@app/hooks/api/honeyTokens/enums";

import { THoneyTokenForm } from "../schemas";
import { HoneyTokenReviewSection } from "./HoneyTokenReviewSection";

export const AwsHoneyTokenReviewFields = () => {
  const { watch } = useFormContext<THoneyTokenForm & { type: HoneyTokenType.AWS }>();

  const { accessKeyId, secretAccessKey } = watch("secretsMapping");

  return (
    <HoneyTokenReviewSection label="密钥映射">
      <Detail>
        <DetailLabel>访问密钥 ID</DetailLabel>
        <DetailValue>{accessKeyId}</DetailValue>
      </Detail>
      <Detail>
        <DetailLabel>密钥访问密钥</DetailLabel>
        <DetailValue>{secretAccessKey}</DetailValue>
      </Detail>
    </HoneyTokenReviewSection>
  );
};
