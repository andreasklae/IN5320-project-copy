import React, { useState } from "react";
import { useInspectionQuery } from "../API/inspectionFormQuery.js";
import { useSchoolsQuery } from "../API/schoolsQuery.js";
import { fetchInspectionEvents } from "../API/fetchInspectionEvents.js";
import { useInspectionMutation } from "../API/mutateInspectionEvents.js";
import { YesNoField } from "../components/YesNoField.jsx";
import { useSchool } from "../context/SchoolContext.jsx";
import {
  CircularLoader,
  NoticeBox,
  SingleSelectField,
  SingleSelectOption,
  SingleSelectFieldFF,
  InputFieldFF,
  ReactFinalForm,
  Button,
  TextAreaFieldFF,
  CalendarInput,
} from "@dhis2/ui";
import { useAlert } from '@dhis2/app-runtime';
import styles from "../styles/InspectionForm.module.css";



export const InspectionForm = ({ onNavigate = () => {} }) => {

  // validation function: every field requires input 
  const isEmpty = (value) => value === undefined || value === null || value === '';
  const required = value => (isEmpty(value) ? 'This field is required' : undefined);

  // Inspection Form metadata
  const {
    loading: fieldsLoading, 
    error: fieldsError,
    data: fieldsData 
  } = useInspectionQuery();

  const {
    loading: schoolsLoading,
    error: schoolsError,
    data: schoolsData
  } = useSchoolsQuery();

  // fetch school id from context
  const { schoolId, setSchoolId } = useSchool();

  const { show: showSchoolAlert } = useAlert("Pick a school first");
  const { show: showDateAlert } = useAlert("Pick a date first");


  const [submissionSuccess, setSubmissionSuccess] = useState(false);
  const [formResetKey, setFormResetKey] = useState(0);

  // Selected school will be passed as a prop from the Homepage component
  const [inspectionDate, setInspectionDate] = useState(new Date().toISOString().slice(0, 10)); // set to today

  const handleSchoolChange = (school) => {
    setSchoolId(school);
  }

  const handleDateChange = (date) => {
    if(!date) {
      setInspectionDate(null);
      return;
    }

    const selected = date.dateCalendarString ?? date.calendarDateString;

    setInspectionDate(selected);
  }

  const [mutate, { 
    loading: inspectionLoading, 
    error: inspectionError
  }] = useInspectionMutation();

  const {
    loading: eventsLoading, 
    error: eventsError, 
    data: inspectionEvents, 
    refetch: refetchEvents
  } = fetchInspectionEvents(schoolId || null);
 

  if (fieldsLoading) {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.75rem",
        }}
      >
        <CircularLoader small />
        <span>Loading fields...</span>
      </div>
    );
  }

  if (fieldsError) {
    return (
      <NoticeBox error title="Could not load fields">
        {fieldsError.message}
      </NoticeBox>
    );
  }

  if (!fieldsData) return;

  const programStageInspection = fieldsData.program.programStages[0];
  const programStageId = programStageInspection.id;
  const dataElements = programStageInspection.programStageDataElements;

  // data element IDs for numeric cross-field validation, used below jb
  const TOTAL_CLASSROOMS_ID = 'ya5SyA5hej4'; // taken from InspectionFormData.js
  const CLEAN_SECURE_CLASSROOMS_ID = 'XIgpDhDC4Ol';
  const TEACHER_TOILETS_ID = 'I13NTyLrHBm';


  const postInspection = async (values) => {
    if (!schoolId) {
      showSchoolAlert();
      return;
    }
    if (!inspectionDate) {
      showDateAlert();
      return;
    }
    
    const { notes, ...rest } = values;
    const payload = {
      orgUnit: schoolId,
      occurredAt: inspectionDate,
      dataValues: Object.entries(rest).map(([dataElement, value]) => ({
        dataElement,
        value,
      })),
      notes: notes ? [{ value: notes }] : [],
    };
    try {
      await mutate(payload);
      if (refetchEvents) {
        await refetchEvents();
      }
      setSubmissionSuccess(true);
    } catch (error) {
      console.log("Error submitting inspection", error);
    }
  }

  // Helper functions to map options values {code, name} to {value, label}
  const toSelectOptions = (options) => {
    if (options.length === 0 || !options) {
      return [
        { value: '1', label: 'Strongly disagree' },
        { value: '2', label: 'Disagree' },
        { value: '3', label: 'Undecided' },
        { value: '4', label: 'Agree' },
        { value: '5', label: 'Strongly agree' },
      ];
    }
    return(
      options.map(({ code, name }) => ({
        value: code, label: name
      }))
    );
  }

  // helper functions to validate numeric inputs
  const mustBeNumber = (value) => {
    if (isEmpty(value)) {
      return 'This field is required';
    }
    return isNaN(value) ? 'Please enter a number' : undefined; // if its not a number
  }
  const minValue = (min, message) => (value) => {
    if (isEmpty(value)) return undefined;
    return Number(value) < min ? (message || `Value must be at least ${min}`) : undefined; //
  }
  const maxValue = (max, message) => (value) => {
    if (isEmpty(value)) return undefined;
    return Number(value) > max ? (message || `Value must be at most ${max}`) : undefined;
  }
  const composeValidators = (...validators) => (value, allValues) => {
    return validators.reduce(
      (error, validator) => error || validator(value, allValues),
      undefined
    );
  }
  const notNegative = (value) => {
    if (isEmpty(value)) return undefined;
    return Number(value) < 0 ? 'This number cannot be negative' : undefined;
  }
  const classroomsNotExceedTotal = (value, allValues) => { // this is for the toilet field
    if (isEmpty(value)) return undefined;
    const totalValue = allValues?.[TOTAL_CLASSROOMS_ID];
    if (isEmpty(totalValue)) return undefined;
    const total = Number(totalValue);
    if (Number.isNaN(total)) return undefined;
    return Number(value) > total ? 'Cannot exceed total number of classrooms' : undefined;
  }

  const { Form, Field } = ReactFinalForm;

  const isFollowUpQuestion = (index) => {
    const previousElement = dataElements[index - 1];
    return previousElement?.dataElement?.valueType === "BOOLEAN";
  };

  const isFieldVisible = (index, formValues) => {
    if (!isFollowUpQuestion(index)) {
      return true;
    }
    const previousElement = dataElements[index - 1];
    const previousId = previousElement?.dataElement?.id;
    if (!previousId) {
      return true;
    }
    return formValues?.[previousId] === 'true';
  };

  const validateWhenVisible = (index, validator = required) => (value, allValues) => {
    if (!isFieldVisible(index, allValues)) {
      return undefined;
    }
    return validator(value, allValues);
  };

  const handleNewForm = () => {
    setSubmissionSuccess(false);
    setFormResetKey((key) => key + 1);
    setInspectionDate(new Date().toISOString().slice(0, 10));
  };

  const handleNavigate = (page) => {
    if (typeof onNavigate === "function") {
      onNavigate(page);
    }
  };

  if (submissionSuccess) {
    return (
      <div>
        <h1>Inspection Form</h1>
        <NoticeBox success title="Submission successful">
          Your inspection was submitted successfully.
        </NoticeBox>
        <div className={styles.successActions}>
          <Button onClick={handleNewForm}>
            Submit another inspection
          </Button>
          <Button onClick={() => handleNavigate("ResourceCount")}>
            Go to resource count
          </Button>
          <Button primary onClick={() => handleNavigate("Walkthrough")}>
            Go to walkthrough
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <h1>Inspection Form</h1>
      <h3>New Inspection</h3>

      {/* School and date picker */}
      <div className={styles.schoolInputs}>
        <div className={styles.school}>
          {schoolsLoading && 
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.75rem",
              }}
            >
              <CircularLoader small/>
              <span>Loading schools...</span>
            </div>
          }
          {schoolsError && 
            <NoticeBox error title="Could not load schools">
              {schoolsError.message}
            </NoticeBox>
          }
          {schoolsData && <SingleSelectField 
            label="School" 
            selected={schoolId}
            onChange={({ selected }) => handleSchoolChange(selected)}
            error={!schoolId} // show error if no school selected
            validationText={!schoolId ? "Please select the school you are inspecting" : ""} // validation text jb
          >
            {schoolsData.schools.children.map((school) => {
              return(
                <SingleSelectOption
                  key={school.id}
                  label={school.name}
                  value={school.id}
                >
                </SingleSelectOption>
              );
            })}
          </SingleSelectField>
          }
        </div>

        <div className={styles.dateInput}>
          <CalendarInput
            label="Date of inspection"
            calendar="iso8601"
            locale="en"
            date={inspectionDate || undefined}
            onDateSelect={handleDateChange}
          />

        </div>
      </div>


      {/* Form fields */}
      <Form 
        key={formResetKey}
        onSubmit={postInspection}
      >
        {({ handleSubmit, invalid, submitting, values = {} }) => { //added invalid and submitting jb
          return(
            <form onSubmit={handleSubmit}
              className={styles.formContainer}
            >
              {dataElements.map((element, index) => {
                if (!isFieldVisible(index, values)) {
                  return null;
                }

                const isBoolean = element.dataElement.valueType === "BOOLEAN";

                if (element.dataElement.optionSet) {
                  return(
                     <Field
                      key={element.dataElement.id}
                      label={element.dataElement.formName}
                      name={element.dataElement.id}
                      component={SingleSelectFieldFF}
                      options={
                        toSelectOptions(element.dataElement.optionSet.options)
                      }
                      validate={validateWhenVisible(index)} // added jb
                    />                  
                  );
                }

                if (isBoolean) {
                  return(
                    <YesNoField 
                      key={element.dataElement.id}
                      name={element.dataElement.id}
                      label={element.dataElement.formName}
                      validate={validateWhenVisible(index)} // added jb
                    />
                  );
                }
                // for each field specific rule jb
                const baseValidator = (() => {
                  if (element.dataElement.id === TOTAL_CLASSROOMS_ID) {
                    return composeValidators(
                      mustBeNumber,
                      minValue(1, 'School must have at least one classroom'),
                      maxValue(50, 'School can only have max. 50 classrooms')
                    );
                  }
                  if (element.dataElement.id === CLEAN_SECURE_CLASSROOMS_ID) {
                    return composeValidators(
                      mustBeNumber,
                      notNegative, // cannot be negative
                      classroomsNotExceedTotal // cannot exceed total classrooms
                    );
                  }
                  if (element.dataElement.id === TEACHER_TOILETS_ID) {
                    return composeValidators(
                      mustBeNumber,
                      minValue(1, 'There must be at least one teacher toilet'),
                      maxValue(20, 'Cannot exceed 20 teacher toilets')
                    );
                  }
                  return required;
                })();

                return(
                  <Field
                    key={element.dataElement.id}
                    type="number"
                    label={element.dataElement.formName}
                    name={element.dataElement.id}
                    component={InputFieldFF}
                    validate={validateWhenVisible(index, baseValidator)}
                  />
                );
              })}

              <Field
                label="Inspection notes"
                name="notes"
                placeholder="Type here..."
                component={TextAreaFieldFF}
                validate={required} // added jb
              />

              <Button 
                type="submit" 
                primary
                //disabled={invalid || submitting} // disabled till valid jb
                >
                {inspectionLoading ? "Submitting..." : "Submit form"}
              </Button>

              {inspectionError && 
                <NoticeBox error title="Submission failed">
                  {inspectionError.message}
                </NoticeBox>}
            </form>
          );
        }}
      </Form>
    </div>
  );
}
