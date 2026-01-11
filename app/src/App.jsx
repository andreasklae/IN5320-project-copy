import React from "react";
import classes from "./App.module.css";
import { useState } from "react";

import { Homepage } from "./pages/Homepage.jsx";
import { History } from "./pages/History.jsx";
import { Walkthrough } from "./pages/Walkthrough.jsx";
import { InspectionForm } from "./pages/InspectionForm.jsx";
import { ResourceCount } from "./pages/ResourceCount.jsx";
import { Navigation } from "./components/Navigation.jsx";
import { SchoolProvider } from "./context/SchoolContext.jsx";

function MyApp() {
  const [activePage, setActivePage] = useState("Homepage");

  function activePageHandler(page) {
    setActivePage(page);
  }

  return (
    <SchoolProvider>
      <div className={classes.container}>
        <div className={classes.left}>
          <Navigation
            activePage={activePage}
            activePageHandler={activePageHandler}
          />
        </div>
        <div className={classes.right}>
          <div className={classes.pageWrapper}>
            {activePage === "Homepage" && <Homepage onNavigate={activePageHandler}/>}
            {activePage === "History" && <History onNavigate={activePageHandler} />}
            {activePage === "Walkthrough" && <Walkthrough onNavigate={activePageHandler} />}
            {activePage === "InspectionForm" && <InspectionForm onNavigate={activePageHandler} />}
            {activePage === "ResourceCount" && <ResourceCount onNavigate={activePageHandler} />}
          </div>
        </div>
      </div>
    </SchoolProvider>
  );
}

export default MyApp;
