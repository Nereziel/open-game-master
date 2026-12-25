import catalog from "./cs.json";
import names from "../content/names-cs.json";
import { installNameTables } from "./fr-tables.ts";
import { installCatalog } from "./translate.ts";

installNameTables("cs", names);
installCatalog("cs", catalog);
