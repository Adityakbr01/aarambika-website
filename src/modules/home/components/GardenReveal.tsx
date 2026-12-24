import { ArrowRight } from 'lucide-react'

function Palm({ transform }: { transform: string }) {
  return <g transform={transform} strokeWidth="1.25">
    <path d="M-6 0Q7-57 0-106Q12-53 0 0" />
    <g transform="translate(0 -106)">
      {[-1,1].map(side => <g key={side} transform={`scale(${side} 1)`}>
        {[-46,-8,30,62].map(angle =>
          <g key={angle} transform={`rotate(${angle})`}>
            <path d="M0 0Q31-24 57 8Q28-14 0 0" />
            <path strokeWidth=".75" d="M10-5l-1 6m7-8-1 7m7-9-1 9m7-9-2 10m8-8-1 9m7-6-1 9m7-5v8m5-4 1 6" />
          </g>
        )}
      </g>)}
    </g>
  </g>
}

export function GardenReveal({ loading, skip }: { loading: boolean; skip: () => void }) {
  return <div className="garden-curtain absolute inset-0 grid place-items-center overflow-hidden" inert={!loading}>
    <div className="arrival-title relative flex flex-col items-center text-center">
      <svg className="arrival-sketch" viewBox="0 0 760 245" fill="none" stroke="currentColor" aria-hidden="true">
        <g className="arrival-sun" strokeWidth=".85">
          <circle cx="380" cy="128" r="108" opacity=".33"/>
          <circle cx="380" cy="128" r="93" opacity=".58"/>
          {Array.from({length: 55}, (_, i) =>
            <path key={i} d={`M380 49V${i%3 ? 40 : 32}`} transform={`rotate(${i*5-135} 380 128)`}/>
          )}
          <circle cx="380" cy="128" r="65" fill="currentColor" fillOpacity=".09"/>
        </g>
        <g className="arrival-palms">
          <Palm transform="translate(170 221) rotate(-6)"/>
          <Palm transform="translate(104 221) scale(.62) rotate(8)"/>
          <Palm transform="translate(582 221) scale(.84) rotate(7)"/>
          <Palm transform="translate(642 221) scale(.55) rotate(-4)"/>
        </g>
        <g className="arrival-ink" strokeWidth="1.6" strokeLinejoin="round">
          <path d="M199 165 380 58 561 165V221H199Z" fill="#102c23" stroke="none"/>
          <path d="M222 150 380 57 538 150M234 150 380 65 526 150M281 150V132L380 78 479 132V150M380 78V150M350 95V150M410 95V150M320 112V150M440 112V150M302 121H458"/>
          <path d="M180 175 218 150H542L580 175ZM185 180H575M211 185H549M198 190H562M190 169H570M203 161H557"/>
          {[212,292,380,468,548].map(x => <path key={x} transform={`translate(${x})`} d="M-4 220V181H4V220M-8 220V212H8V220"/>)}
          {[252,336,424,508].map(x => <path key={x} transform={`translate(${x})`} d="M-22 221V208C-22 186 22 186 22 208V221M0 192V221M-22 207H22"/>)}
          <path d="M30 221H730M309 226H451M299 231H461M290 236H470"/>
        </g>
      </svg>
      <div className="arrival-name overflow-hidden" aria-hidden="true">
        <span className="block">Aarambika</span>
      </div>
      <p className="arrival-place mt-3 flex items-center gap-4 text-[10px] font-medium uppercase tracking-[.32em] sm:text-xs">
        Bengaluru <span className="size-1 rotate-45 bg-current"/> Karnataka
      </p>
      <div className="arrival-line relative mt-8 h-px w-44 overflow-hidden bg-white/15 sm:mt-10 sm:w-64" />
      <span className="sr-only" role="status">{loading ? 'Loading the 3D garden' : ''}</span>
    </div>
    <button onClick={skip} className="group absolute flex min-h-11 items-center gap-2 text-xs font-semibold uppercase tracking-[.18em] transition-colors hover:text-white">
      Skip 3D <ArrowRight size={16} className="transition-transform group-hover:translate-x-1"/>
    </button>
  </div>
}
