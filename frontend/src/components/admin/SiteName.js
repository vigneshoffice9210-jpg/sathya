"use client";
import { createContext, useContext } from "react";

/** The website name (Admin → Site settings), for admin widgets such as the Google preview. */
const SiteNameContext = createContext("");
export const SiteNameProvider = ({ name, children }) => <SiteNameContext.Provider value={name}>{children}</SiteNameContext.Provider>;
export const useSiteName = () => useContext(SiteNameContext);
