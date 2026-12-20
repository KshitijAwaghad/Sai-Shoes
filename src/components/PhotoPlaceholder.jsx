// Unbranded category sketches stand in for missing photographs.
// Never draw over an assigned image or infer a specific product colour.
const outlines = {
  Casual: "M12 100Q17 84 35 82L94 67L141 43Q156 36 167 59Q195 69 207 47Q218 56 221 93L163 95L119 103L27 109Z",
  Sandals: "M12 102Q27 94 56 94L79 62L133 52L158 86L194 80L209 56L217 60L222 94L125 106L51 110Z",
  Sports: "M12 101Q17 89 39 88L78 80Q105 72 127 46L140 35Q150 35 155 52Q168 62 187 52L205 44Q212 44 213 59L225 90Q165 89 139 98Q44 113 12 101Z",
  Sneakers: "M12 98Q14 81 30 81L84 75L107 65L143 35L151 39L153 54Q176 67 204 47Q212 44 215 55L220 97Z",
  Boots: "M12 99Q14 83 33 82L64 78L107 57L132 16L145 19L147 29Q163 17 178 24L205 20Q211 19 212 26L207 59L222 93L152 95L50 106Z",
  Formal: "M12 101Q10 93 31 88L83 80Q114 74 144 48L153 58Q179 68 207 55Q217 68 216 93L159 93Q126 105 74 105Q26 106 12 101Z",
};

function FormalUpper({ id }) {
  if (id === 10) return (
    <path d="M92 77L136 54L163 73L144 92ZM124 67L147 58L157 75L134 84ZM129 71L143 65L150 75L135 79Z" />
  );
  if (id === 16) return (
    <path d="M19 94Q30 90 72 87L130 59M93 78L110 90L133 74L122 62ZM108 76L116 72" />
  );
  return <path d="M97 75L142 51L155 79Q138 90 125 85ZM111 69L118 75M119 64L126 70M127 60L134 66M135 55L142 61" />;
}

export default function PhotoPlaceholder({ product }) {
  const { category, id } = product;
  const formal = category === "Formal";
  const boot = category === "Boots";
  const casual = category === "Sneakers";
  const pattern = [1, 3, 7].includes(id) ? "panels" : [2, 9, 18].includes(id) ? "mesh" : "straps";
  const upper = Object.hasOwn(outlines, category) && outlines[category];
  const sole = formal
    ? "M10 101Q51 109 115 102L159 93H218V109H169L165 101Q70 120 10 107Z"
    : casual
      ? "M10 98H223V112Q65 121 14 111Z"
      : "M9 99Q47 110 125 98L222 89L228 99L224 108L173 113L146 110Q35 128 9 107Z";
  return (
    <div className="sketch product-image" role="img" aria-label={category + " sketch, product photo pending"}>
      {upper && (
        <svg viewBox="0 0 240 135" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round" aria-hidden="true">
          <path strokeWidth="0.7" opacity=".35" d="M4 118H236M4 122H236M14 67V128M221 48V128" />
          <path d={upper} fill="currentColor" fillOpacity=".04" />
          <path d={upper} strokeDasharray="2 2" strokeWidth=".65" transform="translate(2 4) scale(.98 .94)" />
          <path d={sole} fill="var(--sheet)" />
          {category === "Sandals" ? (
            <path d="M55 94L112 89L152 85M80 62L112 89L132 53M12 102Q43 110 130 96L220 86" />
          ) : category === "Casual" ? (
            <path d="M29 87Q61 81 87 98L116 64L156 51M153 48L164 87M194 61L187 90" />
          ) : formal ? (
            <>
              <FormalUpper id={id} />
              <path d="M174 98H216M174 102H216M191 60L185 92M49 86Q62 91 58 104" />
            </>
          ) : (
            <>
              <path d="M15 94Q52 82 69 100M151 54Q176 73 212 54M174 94Q185 71 216 69M181 94Q192 76 217 75" />
              <path d="M81 77L134 39L143 53L96 86ZM96 70L102 77M105 63L111 70M114 57L120 64M123 50L129 57M132 44L138 51" />
              {boot && <path d="M140 37L159 47L182 38L209 33M143 27L151 31M147 40L154 43M175 47L207 40M33 115L144 112M174 112L221 108" strokeWidth="4" strokeDasharray="9 3" />}
              {pattern === "panels" && <path d="M70 101L105 84L148 56L169 91M81 101L147 66L159 94M113 98L141 76" />}
              {pattern === "mesh" && <path d="M61 84L86 101L161 91L148 58M78 90Q101 99 154 72M27 100L47 85" />}
              {pattern === "straps" && <path d="M67 102L78 87L95 99L119 75L137 96L159 64L182 82M45 96L58 87" />}
              <path d="M26 107Q90 117 151 104L216 100" strokeDasharray="2 2" />
            </>
          )}
        </svg>
      )}
      <span>Photo pending</span>
    </div>
  );
}
