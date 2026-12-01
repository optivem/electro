import { ApiScreen } from "@/components/ApiScreen";
import { PlannedScreen } from "@/components/PlannedScreen";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { api } from "@/lib/api";
import "./style.css";

export default function Report() {
  return moduleRoutes("report", <ApiScreen load={api.report.get}>{(dto) => <PlannedScreen slug="report" plan={dto.data.plan} />}</ApiScreen>);
}
