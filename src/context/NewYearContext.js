import { createContext, useContext } from "react";

export const NewYearContext = createContext(null);
export const useNewYear = () => useContext(NewYearContext);
