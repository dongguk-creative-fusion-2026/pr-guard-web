/** Decoration only. Severity and counts are always rendered as text. */
export function ShieldArt() {
  const outline = "M156 18 Q178 33 207 38 V73 Q207 114 156 142 Q105 114 105 73 V38 Q134 33 156 18Z";
  return <svg viewBox="0 0 312 190" fill="none" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="pg-glass" x2=".86" y2="1">
        <stop stopColor="#99fff0" stopOpacity=".65"/><stop offset=".35" stopColor="#18baa2" stopOpacity=".47"/>
        <stop offset=".7" stopColor="#09675f" stopOpacity=".74"/><stop offset="1" stopColor="#3ff8de" stopOpacity=".8"/>
      </linearGradient>
      <linearGradient id="pg-edge" x2=".7" y2="1">
        <stop stopColor="#edfffb"/><stop offset=".6" stopColor="#56fbd5"/><stop offset="1" stopColor="#19a39d"/>
      </linearGradient>
      <pattern id="pg-dots" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r=".95" fill="#81ebd9" opacity=".28"/></pattern>
      <radialGradient id="pg-light"><stop stopColor="#40f4cb" stopOpacity=".26"/><stop offset="1" stopColor="#0ca397" stopOpacity="0"/></radialGradient>
    </defs>
    <rect width="312" height="190" fill="url(#pg-dots)"/>
    <ellipse cx="158" cy="94" rx="151" ry="100" fill="url(#pg-light)"/>
    <g stroke="#5fecd2" strokeWidth=".8">
      {[0, 1, 2].map(i=><path key={i} transform={`translate(0 ${i*6})`} d="M156 101 242 133 156 165 70 133Z" fill="#1ba694" fillOpacity=".09" opacity={.72-i*.21}/>)}
      <path d="M17 87H64L96 63H126M204 98H237L261 77H299M38 144H82M209 56H235L255 38H286" opacity=".5"/>
      <circle cx="156" cy="84" r="78" strokeDasharray="2 5" opacity=".5"/>
      <ellipse cx="156" cy="133" rx="48" ry="12" fill="url(#pg-light)" opacity=".65"/>
    </g>
    <g transform="translate(14 0) skewX(-6)">
      {[12,6].map(dx=><path key={dx} d={outline} transform={`translate(${dx} -2)`} fill="#103d40" stroke="#4eeace" opacity=".56"/>)}
      <path d={outline} fill="#0d3435" stroke="url(#pg-edge)" strokeWidth="2.4"/>
      <path d={outline} fill="url(#pg-glass)"/>
      <path d="M156 19V141Q105 113 105 73V39Q134 34 156 19" fill="#bafff6" opacity=".12"/>
      <path d="M156 28Q177 40 198 45V72Q198 107 156 132Q114 107 114 72V45Q135 40 156 28Z" stroke="#adfff1" strokeOpacity=".6"/>
      <path d="M144 76a12 12 0 1 1 18 10.4L166 102H146L150 86.4A12 12 0 0 1 144 76" fill="#c9fff2" stroke="#f0fffd" strokeLinejoin="round"/>
    </g>
    {[[64,87],[261,77],[255,38],[242,133],[70,133],[103,38]].map(([x,y])=><g key={x}>
      <circle cx={x} cy={y} r="5" fill="#51ffd3" opacity=".18"/><circle cx={x} cy={y} r="2.2" fill="#97ffdf"/>
    </g>)}
  </svg>;
}
