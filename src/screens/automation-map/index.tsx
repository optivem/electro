import { ApiScreen } from "@/components/ApiScreen";
import { PlannedScreen } from "@/components/PlannedScreen";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { api } from "@/lib/api";
import "./style.css";

export default function AutomationMap() {
  return moduleRoutes("automation-map", <ApiScreen load={api.automationMap.get}>{(dto) => <PlannedScreen slug="automation-map" plan={dto.data.plan} />}</ApiScreen>);
}
