import { ApiScreen } from "@/components/ApiScreen";
import { PlannedScreen } from "@/components/PlannedScreen";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { api } from "@/lib/api";
import "./style.css";

export default function Tests() {
  return moduleRoutes("tests", <ApiScreen load={api.tests.get}>{(dto) => <PlannedScreen slug="tests" plan={dto.data.plan} />}</ApiScreen>);
}
