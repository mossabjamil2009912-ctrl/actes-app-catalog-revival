import { createContext, useContext } from "react";

/** Printing belongs to the staff/user path; the customer path turns it off for every viewer inside it. */
export const PrintAccess = createContext(true);
export const usePrintAccess = () => useContext(PrintAccess);
