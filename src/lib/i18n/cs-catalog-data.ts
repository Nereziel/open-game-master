// Keep authored subclass prose and reviewed UI wording in the same Czech
// chunk without editing the generated gettext catalog.
import catalog from "./cs.json";
import authoredSubclassText from "./authored-subclass-text-cs.json";

const combinedCatalog = {
  ...catalog,
  messages: {
    ...authoredSubclassText,
    ...catalog.messages,
    // Reviewed wording wins even after the generated catalog is refreshed.
    "Prepared list full": "Více kouzel připravit nelze",
    "Choose which die counts": "Vyber, která kostka platí",
  },
};

export default combinedCatalog;
