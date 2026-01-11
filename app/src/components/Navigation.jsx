import React from "react";
import { Menu, MenuItem } from "@dhis2/ui";

export function Navigation(props) {
  return (
    <Menu>
      <MenuItem
        label="Homepage"
        active={props.activePage == "Homepage"}
        onClick={() => props.activePageHandler("Homepage")}
      />
      <MenuItem
        label="History"
        active={props.activePage == "History"}
        onClick={() => props.activePageHandler("History")}
      />
      <MenuItem
        label="Inspection form"
        active={props.activePage == "InspectionForm"}
        onClick={() => props.activePageHandler("InspectionForm")}
      />
      <MenuItem
        label="Resource Count"
        active={props.activePage == "ResourceCount"}
        onClick={() => props.activePageHandler("ResourceCount")}
      />
      <MenuItem
        label="Walkthrough"
        active={props.activePage == "Walkthrough"}
        onClick={() => props.activePageHandler("Walkthrough")}
      />
    </Menu>
  );
}
