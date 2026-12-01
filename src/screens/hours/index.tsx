import { ApiScreen } from "@/components/ApiScreen";
import { PlannedScreen } from "@/components/PlannedScreen";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { api } from "@/lib/api";
import "./style.css";

export default function Hours() {
  return moduleRoutes("hours", <ApiScreen load={api.hours.get}>{(dto) => <PlannedScreen slug="hours" plan={dto.data.plan} />}</ApiScreen>);
}
