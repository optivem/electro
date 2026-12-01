import { ApiScreen } from "@/components/ApiScreen";
import { PlannedScreen } from "@/components/PlannedScreen";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { api } from "@/lib/api";
import "./style.css";

export default function Papers() {
  return moduleRoutes("papers", <ApiScreen load={api.papers.get}>{(dto) => <PlannedScreen slug="papers" plan={dto.data.plan} />}</ApiScreen>);
}
