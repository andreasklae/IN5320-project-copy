import {
    ReactFinalForm,
    RadioFieldFF
} from '@dhis2/ui';
import styles from "../styles/YesNoField.module.css"


const { Field } = ReactFinalForm;

export const YesNoField = ({
    name,
    label,
    validate,
}) => {

    return(
    <div key={name}>
        {label && <span>{label}</span>}
        <div className={styles.container}>
            <Field
                label="Yes"
                name={name}
                type="radio"
                value="true"
                component={RadioFieldFF}
                validate={validate}
            />
            <Field
                label="No"
                name={name}
                type="radio"
                value="false"
                component={RadioFieldFF}
            />
        </div>
    </div>
    );
}
