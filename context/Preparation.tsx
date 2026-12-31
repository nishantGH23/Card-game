"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSocketContext } from "@/context/SocketContext";
import type { PlayerType } from "@/app/types";
import { createBotTeam } from "@/lib/battleEngine/bot";
import { portrait } from "@/lib/portrait";
import { readBuild, saveBuild, type Build, type RosterFighter } from "@/lib/fighterStyle";

type Picked = Pick<RosterFighter, "id" | "name" | "image" | "universe"> & Build;
type Team = { player: PlayerType; characters: Picked[] };
type PlayerMap = Record<string, PlayerType>;

function useLineup(solo: boolean) {
  const [roster, setRoster] = useState<RosterFighter[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [builds, setBuilds] = useState<Record<number, Build>>({});
  const [temporary, setTemporary] = useState(false);
  const [selection, setSelection] = useState<number[] | null>(null);
  const scroll = useRef(0);
  const [battleStyle, setBattleStyle] = useState("Arena");
  const arena = battleStyle === "Arena";
  const [teams, setTeams] = useState<(Team | ReturnType<typeof createBotTeam>)[]>([]);
  const router = useRouter();
  const { socket, playerMap, setPlayerMap, myRoomId } = useSocketContext();
  const myRole = socket?.id ? playerMap[socket.id] ?? "Player 1" : "Player 1";
  const isHost = myRole === "Player 1";
  const opponentRole = isHost ? "Player 2" : "Player 1";

  useEffect(() => {
    const controller = new AbortController();
    fetch(process.env.NEXT_PUBLIC_ANDROID === "1" ? "/roster.json" : "/api/characters",
      { cache: "no-store", signal: controller.signal })
      .then(res => {
        if (!res.ok) throw Error("Roster unavailable");
        return res.json();
      })
      .then((fighters: RosterFighter[]) => {
        if (controller.signal.aborted) return;
        if (!fighters.length) throw Error("Roster empty");
        if (solo) setTeams([createBotTeam(fighters)]);
        setBuilds(Object.fromEntries(fighters.map(f => [f.id, readBuild(f)])));
        setRoster(fighters);
      })
      .catch(() => { if (!controller.signal.aborted) setLoadError(true); });
    return () => controller.abort();
  }, [solo]);

  // Stay subscribed while editing. The host can start a confirmed match from either view.
  useEffect(() => {
    if (solo || !socket || !myRoomId) return;
    const handlePlayerJoined = ({ players }: { players: { id: string; player: PlayerType }[] }) => {
      const idToPlayerMap = players.reduce((acc: PlayerMap, { id, player }) => {
        acc[id] = player;
        return acc;
      }, {} as PlayerMap);
      setPlayerMap(idToPlayerMap);
    };

    const handleTeamSelected = (incomingTeams: Team[]) => {
      setTeams(incomingTeams.map(team => ({
        ...team, characters: team.characters.map(c => portrait(c, "local")),
      })));
    };

    const handleGoToBattle = (confirmedTeams: Team[]) => {
      if(arena)sessionStorage.setItem("arenaTeams",JSON.stringify(confirmedTeams));
      else localStorage.setItem("battleTeams", JSON.stringify(confirmedTeams));
      router.push(arena ? "/battle-page/arena" : "/battle-page");
    };

    socket.on("playerJoined", handlePlayerJoined);
    socket.on("teamSelected", handleTeamSelected);
    socket.on("goToBattle", handleGoToBattle);

    socket.emit("getTeams", myRoomId);
    return () => {
      socket.off("playerJoined", handlePlayerJoined);
      socket.off("teamSelected", handleTeamSelected);
      socket.off("goToBattle", handleGoToBattle);
    };
  }, [solo, socket, myRoomId, router, setPlayerMap, arena]);

  const myTeam = teams.find(t => t.player === myRole);
  const opponentReady = teams.some(t => t.player === opponentRole && t.characters.length === 4);
  const myReady = myTeam?.characters.length === 4;
  const bothReady = myReady && opponentReady;
  const selected = (selection ?? []).flatMap(id => {
    const fighter = roster.find(c => c.id === id);
    if (!fighter) return [];
    const { name, image, universe } = fighter;
    return [{ id, name, image, universe, ...builds[id] }];
  });

  function edit(fighter: RosterFighter, build: Build) {
    setBuilds(prev => ({ ...prev, [fighter.id]: build }));
    setTemporary(!saveBuild(fighter, build));
  }

  function handleOpenModal() {
    scroll.current = 0;
    setSelection(myTeam?.characters.map(c => c.id) ?? []);
  }

  function confirm() {
    if (selected.length !== 4) return;
    if (solo) setTeams(prev => [...prev.filter(t => t.player !== myRole), { player: myRole, characters: selected }]);
    else socket?.emit("teamSelected", { characters: selected.map(c => portrait(c, "web")), roomId: myRoomId });
    setSelection(null);
  }

  const goToBattle = () => {
    if (!isHost || !bothReady) return;
    if (solo) {
      sessionStorage.setItem("soloTeams", JSON.stringify(teams));
      router.push(arena ? "/solo/arena" : "/solo/battle");
      return;
    }
    if (socket?.connected) socket.emit("goToBattle", myRoomId);
  };

  return {
    solo, myRole, opponentRole, myTeam, isHost, myReady, opponentReady, bothReady,
    battleStyle, setBattleStyle, goToBattle, handleOpenModal, confirm, loadError,
    roster, selection, setSelection, selected, scroll, builds, edit, temporary,
    basePath: solo ? "/solo" : "/battle-preparation",
  };
}

const Preparation = createContext<ReturnType<typeof useLineup> | null>(null);

export function usePreparation() {
  const value = useContext(Preparation);
  if (!value) throw Error("Missing preparation layout");
  return value;
}

function Lineup({ children, solo }: { children: ReactNode; solo: boolean }) {
  const value = useLineup(solo);
  return <Preparation.Provider value={value}>{children}</Preparation.Provider>;
}

export default function PreparationLayout({ children }: { children: ReactNode }) {
  const path = usePathname().replace(/\/$/, "");
  if (path === "/solo/arena" || path === "/solo/battle") return children;
  return <Lineup solo={path.startsWith("/solo")}>{children}</Lineup>;
}
