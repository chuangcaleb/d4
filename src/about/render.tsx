import { renderToStaticMarkup } from "react-dom/server";
import { AboutPage } from "./AboutPage";

export const renderAboutPage = () => renderToStaticMarkup(<AboutPage />);
