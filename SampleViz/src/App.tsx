import { lazy } from "react";
import { createBrowserRouter, RouterProvider } from "react-router";
import { Layout } from "./components/layout";
import HomePage from "./pages/home";
import NotFoundPage from "./pages/notFound";
import "./App.css";

const CreatePage = lazy(() => import("./pages/create"));
const MyVizPage = lazy(() => import("./pages/myViz"));
const SharedPage = lazy(() => import("./pages/shared"));

// A data router, because the Create page needs useBlocker to ask before losing a half-filled form.
const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: "/", element: <HomePage /> },
      { path: "/create", element: <CreatePage /> },
      { path: "/my-viz", element: <MyVizPage /> },
      { path: "/g/:shareId", element: <SharedPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
