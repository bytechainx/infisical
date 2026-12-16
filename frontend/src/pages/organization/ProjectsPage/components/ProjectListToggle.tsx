import { Tabs, TabsList, TabsTrigger } from "@app/components/v3";

export enum ProjectListView {
  MyProjects = "my-projects",
  AllProjects = "all-projects"
}

type Props = {
  value: ProjectListView;
  onChange: (value: ProjectListView) => void;
};

export const ProjectListToggle = ({ value, onChange }: Props) => {
  return (
    <Tabs value={value} onValueChange={(next) => onChange(next as ProjectListView)}>
      <TabsList variant="filled" aria-label="项目列表视图">
        <TabsTrigger value={ProjectListView.MyProjects}>我的项目</TabsTrigger>
        <TabsTrigger value={ProjectListView.AllProjects}>所有项目</TabsTrigger>
      </TabsList>
    </Tabs>
  );
};
