import { FortressCell as Cell } from "../shared/types";

/** Small hand-drawn vector sprites, anchored at the center of an isometric tile. */
export function Structure({ type }: { type: Cell }) {
  if (type === Cell.Wall) return <g stroke="#52594c" strokeWidth="1.5" strokeLinejoin="round">
    <path d="M-34 1 3 20 36 3 0-16Z" fill="#48533d" opacity=".5" />
    <path d="M-34-35 0-18 34-35 34 1 0 19-34 2Z" fill="#9d9f8e" />
    <path d="M0-18 34-35 34 1 0 19Z" fill="#737d75" />
    <path d="M-34-35 0-52 34-35 0-18Z" fill="#dbd6bc" />
    <path d="M-34-13 0 4 34-13M-17-26V-5M16-26V-5M0 4V18" fill="none" />
    {[-26, -9, 9, 26].map((x, i) => <g key={x} transform={`translate(${x},${-39 + (i < 2 ? i * 8 : (3 - i) * 8)})`}><path d="M-8-13 0-17 8-13 8 0 0 4-8 0Z" fill="#c5c2aa" /><path d="M0-4 8-8 8 0 0 4Z" fill="#8d9588" /><path d="M-8-13 0-17 8-13 0-9Z" fill="#e7dfc3" /></g>)}
  </g>;
  if (type === Cell.SpikeTrap) return <g stroke="#4b4540" strokeLinejoin="round" strokeWidth="1.4">
    <path d="M-34 0 0-17 34 0 0 18Z" fill="#655b4d" /><path d="M-34 0 0 18 34 0 34 6 0 24-34 6Z" fill="#414645" />
    {[[0, -7], [-17, 1], [17, 1], [-9, 9], [9, 9]].map(([x,y]) => <g key={`${x}-${y}`} transform={`translate(${x},${y})`}><path d="M-6 4 0-31 6 4 0 8Z" fill="#b9c5ca" /><path d="M0-31 6 4 0 8Z" fill="#606e78" /></g>)}
  </g>;
  if (type === Cell.Barricade) return <g stroke="#533820" strokeWidth="1.5" strokeLinejoin="round">
    {[-23,-8,8,23].map((x,i) => <g key={x} transform={`translate(${x},${Math.abs(i-1.5)*-5})`}><path d="M-7 5-7-39 0-52 7-39 7 5 0 10Z" fill={i%2 ? "#a97742" : "#b88a50"} /><path d="M0-52 7-39 7 5 0 10Z" fill="#85532f" /><path d="M-2-36-2-2" stroke="#d6a76c" /></g>)}<path d="M-30-14 30-14 30-7-30-7Z" fill="#715338" /><circle cx="-24" cy="-10" r="2" fill="#9ea59e" /><circle cx="24" cy="-10" r="2" fill="#9ea59e" />
  </g>;
  if (type === Cell.Keep) return <g stroke="#424c49" strokeWidth="1.7" strokeLinejoin="round">
    <ellipse cx="0" cy="7" rx="39" ry="17" fill="#252d25" opacity=".4" />
    <path d="M-29-7 0-23 29-7 29 9 0 24-29 9Z" fill="#818879" /><path d="M0-23 29-7 29 9 0 24Z" fill="#687268" />
    <path d="M-23-75 0-87 23-75 23-4 0 9-23-4Z" fill="#b3b2a0" /><path d="M0-63 23-75 23-4 0 9Z" fill="#7c8783" />
    <path d="M-23-49 0-37 23-49M-23-24 0-12 23-24M-11-55V-43M12-43V-30M-12-29V-16" fill="none" />
    <path d="M-32-88 0-105 32-88 32-70 0-53-32-70Z" fill="#a9ab9a" /><path d="M0-71 32-88 32-70 0-53Z" fill="#7d887f" /><path d="M-32-88 0-105 32-88 0-71Z" fill="#e0d9b8" /><path d="M-18-86 0-95 18-86 0-76Z" fill="#515e54" />
    {[[-26,-91],[-10,-100],[10,-100],[26,-91],[0,-77]].map(([x,y]) => <path key={`${x}-${y}`} transform={`translate(${x},${y})`} d="M-7-13 0-17 7-13 7 0 0 4-7 0Z" fill="#d2cfb4" />)}
    <path d="M0-88V-141" stroke="#745737" strokeWidth="4" /><path d="M2-138 29-130 3-120Z" fill="#dfa74f" stroke="#92612f" /><path d="M7-46V-36" stroke="#303b38" strokeWidth="5" />
  </g>;
  if (type === Cell.Archer || type === Cell.Turret) return <g stroke="#3c4549" strokeWidth="1.5" strokeLinejoin="round">
    <path d="M-24-2 0-14 24-2 0 12Z" fill="#696d60" /><path d="M-17-33 0-43 17-33 17-3 0 7-17-3Z" fill="#949886" /><path d="M0-23 17-33 17-3 0 7Z" fill="#66756e" />
    <path d="M-15-43 0-49 15-43 8-24-10-24Z" fill="#708b94" /><path d="M-6-61C-14-61-15-49-7-45L5-45C14-51 10-63-1-63Z" fill="#d3c1a1" /><path d="M-10-56Q-10-70 2-66L10-58Z" fill="#bdc8c9" />
    <path d="M-6-27-9-5M7-27 10-6" stroke="#4d453b" strokeWidth="5" /><path d="M-10-40 15-35" stroke="#d1bda0" strokeWidth="5" /><path d="M17-56Q37-35 17-15L20-56 20-15" fill="none" stroke="#b9864a" strokeWidth="2.5" /><path d="M0-35H36L31-39M36-35 31-31" fill="none" stroke="#e1d2a8" />
  </g>;
  return null;
}

export function BuildIcon({ type }: { type: Cell }) {
  return <svg viewBox="-48 -76 96 102" aria-hidden="true"><Structure type={type} /></svg>;
}
