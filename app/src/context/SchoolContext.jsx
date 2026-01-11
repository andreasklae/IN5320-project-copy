import { createContext, useContext, useMemo, useState } from 'react';

const SchoolContext = createContext(null);

export const SchoolProvider = ({ children }) => {
    const [schoolId, setSchoolId] = useState(null);

    const contextValue = useMemo(() => ({
        schoolId,
        setSchoolId
    }), [schoolId]);
    
    return (
        <SchoolContext.Provider value={contextValue}>
            {children}
        </SchoolContext.Provider>
    );
}

export const useSchool = () => {
    const context = useContext(SchoolContext);
    if(!context) {
        throw new Error("useSchool must be used within a SchoolProvider");
    }
    return context;
}