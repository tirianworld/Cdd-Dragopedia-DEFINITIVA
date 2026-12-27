import React from "react";
import { WorldCard, WorldbuildingWorkspaceData } from "../../types/worldbuilding";
import CartoCraftApp from "../../cartocraft/CartoCraftApp";

interface MapsModuleProps {
  cards: WorldCard[];
  workspace: WorldbuildingWorkspaceData;
  playerView?: boolean;
  onUpdateWorkspace: (updater: (prev: WorldbuildingWorkspaceData) => WorldbuildingWorkspaceData) => void;
  onOpenCard: (cardId: string) => void;
}

export function MapsModule(_props: MapsModuleProps) {
  return (
    <div className="h-full w-full flex flex-col min-h-0 overflow-hidden bg-void">
      <CartoCraftApp embedded />
    </div>
  );
}
