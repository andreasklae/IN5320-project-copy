import React from "react";
import { Button } from "@dhis2/ui";
import { AnalyticsContent } from "../components/AnalyticsContent.jsx";

export function History({ onNavigate = () => {} }) {
  return (
    <AnalyticsContent
      title="Inspection History"
      afterContent={
        <Button primary onClick={() => onNavigate("InspectionForm")}>
          Start new inspection
        </Button>
      }
    />
  );
}
