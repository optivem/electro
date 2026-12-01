import { ApiScreen } from "@/components/ApiScreen";
import { PlannedScreen } from "@/components/PlannedScreen";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { api } from "@/lib/api";
import "./style.css";

export default function Roles() {
  return moduleRoutes("roles", <ApiScreen load={api.roles.get}>{(dto) => <PlannedScreen slug="roles" plan={dto.data.plan} />}</ApiScreen>);
}
