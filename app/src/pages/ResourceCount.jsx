import { useState, useEffect } from "react";
import {
  SingleSelectField,
  SingleSelectOption,
  NoticeBox,
  CircularLoader,
  CalendarInput,
  SingleSelectFieldFF,
  InputFieldFF,
  ReactFinalForm,
  Button,
  Card,
  DataTable,
  DataTableHead,
  DataTableBody,
  DataTableRow,
  DataTableCell,
  Tag,
  CssVariables
} from "@dhis2/ui";
import { useAlert } from '@dhis2/app-runtime';
import { useSchoolsQuery } from "../API/schoolsQuery.js";
import { useSchool } from '../context/SchoolContext.jsx';
import { useResourceCountFormQuery } from '../API/resourceCountFormQuery.js';
import { useResourceMutation } from '../API/mutateResourceEvents.js';
import { fetchPreviousResourceCount } from "../API/fetchResourceEvents.js";
import { SchoolEnum } from "../constants/SchoolEnum.js";
import styles from '../styles/ResourceCountForm.module.css';
import { RESOURCE_COUNT_PROGRAM_ID } from "../API/constants.js";

export function ResourceCount({ onNavigate = () => {} }) {

  const {schoolId, setSchoolId } = useSchool();

  const {
    loading: schoolsLoading,
    error: schoolsError,
    data: schoolsData,
  } = useSchoolsQuery();

  const {
    loading: previousLoading,
    error: previousError,
    data: previousData,
    refetch: refetchPreviousData
  } = fetchPreviousResourceCount(schoolId);


  // Resource count form metadata
  const {
    loading: fieldsLoading,
    error: fieldsError,
    data: fieldsData
  } = useResourceCountFormQuery();

  // validation helpers: required, numeric, non-negative, and capped at 1000 jb
  const isEmpty = (value) => value === undefined || value === null || value === '';
  const mustBeNumber = (value) => {
    if (isEmpty(value)) return 'This field is required';
    return isNaN(value) ? 'Please enter a number' : undefined;
  };
  const notNegative = (value) => {
    if (isEmpty(value)) return undefined;
    return Number(value) < 0 ? 'Cannot be negative' : undefined;
  };
  const maxValue = (max, message = `Cannot exceed ${max}`) => (value) => {
    if (isEmpty(value)) return undefined;
    return Number(value) >= max ? message : undefined;
  };
  const composeValidators = (...validators) => (value) =>
    validators.reduce((error, validator) => error || validator(value), undefined);
  const baseResourceValidator = composeValidators( // combined validator for resource counts, which we use below 
    mustBeNumber,
    notNegative,
    maxValue(1000, 'Cannot be 1000 or higher')
  );
  const createResourceValidator = (previousValue = 0) => {
    const prev = Number(previousValue) || 0;
    const deltaThreshold = prev ? Math.max(5, prev * 0.75) : 5;

    const validate = (value) => baseResourceValidator(value);

    const getWarningText = (value) => {
      if (isEmpty(value)) {
        return '';
      }

      const numericValue = Number(value);
      if (Number.isNaN(numericValue)) {
        return '';
      }

      const delta = numericValue - prev;
      if (delta <= 0) {
        return '';
      }

      return delta >= deltaThreshold
        ? "Unexpected high change. Ensure your input is correct"
        : '';
    };

    return { validate, getWarningText };
  };

  const [mutate, {
    loading: submitLoading, 
    error: submitError
  }] = useResourceMutation();

  const { show: showSchoolAlert } = useAlert("Resource count needs a school");

  const [inspectionDate, setInspectionDate] = useState(new Date().toISOString().slice(0, 10));
  const { show: showDateAlert } = useAlert("Resource count needs a date");
  const [submissionSuccess, setSubmissionSuccess] = useState(false);
  const [formResetKey, setFormResetKey] = useState(0);


  const handleSchoolChange = (schoolId) => {
    setSchoolId(schoolId);
  }

  const handleDateChange = (date) => {
    if(!date) {
      setInspectionDate(null);
      return;
    }
    const selected = date.dateCalendarString ?? date.calendarDateString;
    setInspectionDate(selected);
  }

  const postResourceCount = async (values) => {
    if (!schoolId) {
      showSchoolAlert();
      return;
    }
    if(!inspectionDate) {
      showDateAlert();
      return;
    }

    const payload = {
      orgUnit: schoolId,
      occurredAt: inspectionDate,
      dataValues: Object.entries(values).map(([dataElement, value]) => ({
        dataElement,
        value: String(value),
      })),
    };

    try {
      await mutate(payload);
      setSubmissionSuccess(true);
    } catch (error) {
      console.log("Error posting resource count", error);
    }
    
  }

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

  useEffect(() => {
    if (schoolId) {
      refetchPreviousData({
        orgUnit: schoolId,
        program: RESOURCE_COUNT_PROGRAM_ID,
        orgUnitMode: 'SELECTED',
        pageSize: 1,
        order: 'occurredAt:desc',
      });
    }
  }, [schoolId, refetchPreviousData]);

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

  // Filter out "good" variants of desks and seats - only use "actual" counts
  const allFields = fieldsData.program.programStages[0].programStageDataElements;
  const excludeFields = ['oiWpqoC2bhK', 'kfxwC8uXPFw']; // Desks-good, Seats-good
  const fields = allFields.filter(field => !excludeFields.includes(field.dataElement.id));



  const { Form, Field } = ReactFinalForm;


  const previousCounts = previousData ? previousData.events.events[0].dataValues : [];
  const previousById = Object.fromEntries(previousCounts.map(({ dataElement, value }) => [dataElement, Number(value)]));

  const selectedSchool = SchoolEnum.byId(schoolId);
  const numStudents = selectedSchool?.studentCount ?? null;

  if (submissionSuccess) {
    return (
      <div>
        <h1>Resource Count</h1>
        <NoticeBox success title="Submission successful">
          Your resource count was submitted successfully.
        </NoticeBox>
        <div className={styles.successActions}>
          <Button onClick={handleNewForm}>
            Submit another resource count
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
      <h1>Resource Count</h1>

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
          <div className={styles.students}>
            Students: {numStudents ?? '-'}
          </div>
        </div>

        <div className={styles.dateInput}>
          <CalendarInput
            label="Date of count"
            calendar="iso8601"
            locale="en"
            date={inspectionDate || undefined}
            onDateSelect={handleDateChange}
          />
     
        </div>
      </div>

      <Form
        key={formResetKey}
        onSubmit={postResourceCount}
        //initialValues={previousById}
      >
        {({ handleSubmit, values = {}, invalid, submitting }) => { // unable to submit jb
          return(
            <form
              onSubmit={handleSubmit}
            >
              <DataTable>
                <DataTableBody>
                  {fields.map((field) => {
                    const isTeacherField = field.dataElement.name.toLowerCase().includes('teacher');
                    const prev = previousById[field.dataElement.id] ?? 0;
                    const currentValue = values?.[field.dataElement.id];
                    const current = 
                      currentValue === undefined || currentValue === '' 
                      ? prev 
                      : Number(currentValue);
                    const delta = current - prev;
                    const fieldValidator = createResourceValidator(prev);

                    const ratioValue = (() => {
                      if (!numStudents) return '-';
                      if (isTeacherField) {
                        return current > 0 ? (numStudents / current).toFixed(2) : '-';
                      }
                      return (current / numStudents).toFixed(2);
                    })();
                    const ratioLabel = isTeacherField ? 'Per teacher' : 'Per student';

                    let tagProps = { neutral: true };
                    if (delta > 0) tagProps = { positive: true };
                    else if (delta < 0) tagProps = { negative: true };

                    return(
                      <DataTableRow key={field.dataElement.id}>
                        <DataTableCell>
                          <Field
                            key={field.dataElement.id}
                            type="number"
                            name={field.dataElement.id}
                            validate={fieldValidator.validate} // validation jb
                            render={({ input, meta }) => {
                              const hasError = meta.touched && meta.invalid;
                              const warningText = !hasError
                                ? fieldValidator.getWarningText(input.value)
                                : '';
                              const showWarning = Boolean(warningText);

                              return (
                                <InputFieldFF
                                  input={input}
                                  meta={meta}
                                  label={field.dataElement.name}
                                  placeholder={prev !== '' ? `Previous count: ${String(prev)}` : 'No previous count'}
                                  warning={showWarning}
                                  validationText={showWarning ? warningText : undefined}
                                />
                              );
                            }}
                          />
                        </DataTableCell>
                        <DataTableCell>
                        <div className={styles.tagRow}>
                          <Tag {...tagProps}>Change: {delta}</Tag>
                          <Tag neutral>{ratioLabel}: {ratioValue}</Tag>
                        </div>
                        </DataTableCell>
                      </DataTableRow>
                    );
                  })}
                </DataTableBody>
              </DataTable>

              <Button type="submit" primary>
                {submitLoading ? "Submitting..." : "Submit form"}
              </Button>

              {submitError && 
                <NoticeBox error title="Submission failed">
                  {submitError.message}
                </NoticeBox>
              }
            </form>
          );
        }}
      </Form>
    </div>
  );
}
