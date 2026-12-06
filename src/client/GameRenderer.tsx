import { FortressCell as Cell, TroopUnit, type FortressGrid, type RaidFrame } from "../shared/types";
import { Structure } from "./Sprites";

interface Props { grid: FortressGrid; frame?: RaidFrame; editable: boolean; onCellClick: (x: number, y: number) => void; }
const project = (x: number, y: number) => ({ x: 350 + (x - y) * 56, y: 95 + (x + y) * 29 });
const diamond = "0,0 56,29 0,58 -56,29";

export function GameRenderer({ grid, frame, editable, onCellClick }: Props) {
  const tiles = grid.flatMap((row, y) => row.map((cell, x) => ({ cell, x, y }))).sort((a,b) => a.x + a.y - b.x - b.y || a.x - b.x);
  return <svg className="isometric-board" viewBox="40 65 640 365" aria-label="Interactive 5 by 5 isometric fortress" role="group">
    <defs><filter id="board-shadow" x="-30%" y="-30%" width="160%" height="200%"><feGaussianBlur stdDeviation="15" /></filter><linearGradient id="soil-left" x2="0" y2="1"><stop stopColor="#826044" /><stop offset="1" stopColor="#493a2e" /></linearGradient><linearGradient id="soil-right" x2="0" y2="1"><stop stopColor="#6a5139" /><stop offset="1" stopColor="#352d25" /></linearGradient><linearGradient id="stone" x2=".8" y2="1"><stop stopColor="#c6c6a9" /><stop offset="1" stopColor="#a6ad8c" /></linearGradient></defs>
    <ellipse cx="350" cy="365" rx="270" ry="43" fill="#000" opacity=".65" filter="url(#board-shadow)" />
    <path d="M70 240 350 385 350 417 70 272Z" fill="url(#soil-left)" stroke="#372e25" strokeWidth="2" /><path d="M350 385 630 240 630 272 350 417Z" fill="url(#soil-right)" stroke="#372e25" strokeWidth="2" />
    {Array.from({length:5},(_,i) => <g key={i} stroke="#362e25" opacity=".5"><path d={`M${70+i*56} ${240+i*29}v32M${350+i*56} ${385-i*29}v32`} /><path d={`M${70+i*56} ${256+i*29}l56 29M${350+i*56} ${401-i*29}l56-29`} /></g>)}
    {tiles.map(({cell,x,y}) => {
      const point = project(x,y), fixed = cell === Cell.Spawn || cell === Cell.Keep;
      const hit = frame?.events.some(event => "position" in event && event.position.x === x && event.position.y === y);
      return <g key={`${x}-${y}`} transform={`translate(${point.x},${point.y})`} className={`iso-tile ${editable && !fixed ? "editable" : ""} ${hit ? "damage-flash" : ""}`} role="button" tabIndex={editable && !fixed ? 0 : -1} aria-disabled={!editable || fixed} aria-label={`${cell} at ${x + 1}, ${y + 1}`} onClick={() => { if (editable && !fixed) onCellClick(x,y); }} onKeyDown={event => { if ((event.key === "Enter" || event.key === " ") && editable && !fixed) { event.preventDefault(); onCellClick(x,y); } }}>
        <polygon points={diamond} fill={(x+y)%2 ? "#7e9455" : "#8ca35c"} stroke="#a0b56b" strokeWidth="2" />
        <path d="M0 5 47 29 0 53-47 29Z" fill={cell === Cell.Spawn ? "#c9b687" : "url(#stone)"} stroke="#81876b" strokeWidth="1.7" />
        {cell !== Cell.Spawn && <path d="M-39 28-25 21-17 24M4 9 13 15 9 18M9 44 24 36 31 39M-13 41-6 37" fill="none" stroke="#d8d5b6" strokeWidth="2" opacity=".65" />}
        <path d="M-48 28-42 25M28 43 33 40M7 6 13 10" stroke="#9bb662" strokeWidth="4" />
        {cell === Cell.Spawn && <g fill="none" stroke="#796f54" strokeWidth="2.5"><path d="M-24 26-18 29-24 32M-6 26 0 29-6 32M12 26 18 29 12 32" /><text x="-18" y="15" fill="#efe1b6" stroke="none" fontSize="7" fontWeight="900">SPAWN</text></g>}
        <polygon className="tile-highlight" points={diamond} fill="#91ef9c" fillOpacity=".36" stroke="#bcffc2" strokeWidth="2" />
        <g transform="translate(0 29)" pointerEvents="none"><Structure type={cell} /></g>
      </g>;
    })}
    {frame?.troops.map((troop, index) => {
      const point = project(troop.position.x, troop.position.y);
      const offset = (index % 3 - 1) * 10;
      return <g key={troop.id} className="raid-unit" style={{ transform: `translate(${point.x + offset}px, ${point.y + 24 + Math.floor(index/3)*5}px)`, opacity: troop.alive ? 1 : 0 }} pointerEvents="none">
        <ellipse cy="7" rx="8" ry="4" fill="#18211b" opacity=".55" /><path d="M-6-9 0-16 6-9 5 3 0 7-5 3Z" fill={troop.unit === TroopUnit.Tank ? "#b39967" : "#a0c388"} stroke="#283a2c" strokeWidth="1.7" /><circle cy="-19" r="5" fill={troop.unit === TroopUnit.Tank ? "#b9c3c5" : "#8ba771"} stroke="#344b37" /><path d="M-4 7-5 11M4 7 5 11" stroke="#443f36" strokeWidth="3" /><rect x="-10" y="-30" width="20" height="3" rx="1" fill="#343d36" /><rect x="-10" y="-30" width={20 * troop.health / (troop.unit === TroopUnit.Tank ? 80 : 30)} height="3" rx="1" fill="#96ed93" />
      </g>;
    })}
  </svg>;
}
