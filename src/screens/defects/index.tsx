import { ApiScreen } from "@/components/ApiScreen";
import { PlannedScreen } from "@/components/PlannedScreen";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { api } from "@/lib/api";
import "./style.css";

export default function Defects() {
  return moduleRoutes("defects", <ApiScreen load={api.defects.get}>{(dto) => <PlannedScreen slug="defects" plan={dto.data.plan} />}</ApiScreen>);
}
