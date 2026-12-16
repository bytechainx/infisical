type Props = {
  name: string;
  isOptional?: boolean;
};

export const StepTitle = ({ name, isOptional }: Props) => {
  if (!isOptional) return name;
  return (
    <>
      {name} <span className="font-normal text-muted">（可选）</span>
    </>
  );
};
