import React, { useMemo } from "react";
import { useLocation } from "react-router-dom";
import CartoCraftApp from "../cartocraft/CartoCraftApp";
import { ErrorBoundary } from "./ErrorBoundary";

export function WorldMap() {
  const location = useLocation();

  const requestedMapId = useMemo(() => {
    const params = new URLSearchParams(location.search);
    const fromQuery = params.get("map") || params.get("id");
    if (fromQuery) return fromQuery;

    if (typeof window !== "undefined" && window.location.hash.startsWith("#/map/")) {
      return window.location.hash
        .replace("#/map/", "")
        .replace("/no-ui", "")
        .split(/[?&]/)[0];
    }

    return null;
  }, [location.search]);

  return (
    <div className="h-[calc(100vh-3.5rem)] w-full min-w-full bg-void relative overflow-hidden flex flex-col">
      <ErrorBoundary fallbackTitle="Error al cargar el visor cartográfico CartoCraft">
        <CartoCraftApp embedded syncHash initialMapId={requestedMapId} />
      </ErrorBoundary>
    </div>
  );
}
