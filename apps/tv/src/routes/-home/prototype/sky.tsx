import type { PrototypeProps } from "./model";

function AlpineLight() {
  return (
    <svg
      className="sky-art"
      aria-hidden="true"
      viewBox="0 -100 1600 600"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id="sky-air" x2="0" y2="1">
          <stop stopColor="#142441" />
          <stop offset=".23" stopColor="#495b91" />
          <stop offset=".44" stopColor="#c48cab" />
          <stop offset=".61" stopColor="#ffc98f" />
        </linearGradient>
        <radialGradient id="sky-halo">
          <stop stopColor="#fffec8" />
          <stop offset=".21" stopColor="#ffcc85" />
          <stop offset=".55" stopColor="#ff9170" stopOpacity=".55" />
          <stop offset="1" stopColor="#ff9389" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="sky-rock" x2=".1" y2="1">
          <stop stopColor="#373664" />
          <stop offset=".52" stopColor="#78648c" />
          <stop offset="1" stopColor="#ed9d97" />
        </linearGradient>
        <linearGradient id="sky-frost" x2=".4" y2="1">
          <stop stopColor="#fff5cd" />
          <stop offset=".48" stopColor="#ffb398" />
          <stop offset="1" stopColor="#ce798b" />
        </linearGradient>
        <linearGradient id="sky-haze">
          <stop stopColor="#fa9589" stopOpacity="0" />
          <stop offset=".54" stopColor="#ffd49e" />
          <stop offset="1" stopColor="#ff948b" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="sky-shade">
          <stop stopColor="#142441" />
          <stop offset=".45" stopColor="#142441" stopOpacity=".84" />
          <stop offset="1" stopColor="#142441" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="sky-valley" x2="0" y2="1">
          <stop stopColor="#162445" stopOpacity="0" />
          <stop offset=".52" stopColor="#101e36" stopOpacity=".94" />
          <stop offset="1" stopColor="#0b1527" />
        </linearGradient>
        <path
          id="sky-fir"
          d="M0 0 -4 15 -2 14 -7 24 -4 23 -9 34 -5 32 -12 46 -6 43 -14 56 -1 53 0 61 1 53 13 56 7 44 11 46 5 32 9 34 4 22 7 24 2 13 4 15Z"
        />
        <g id="sky-grove">
          <use href="#sky-fir" transform="translate(0 25) scale(.8)" />
          <use href="#sky-fir" transform="translate(12 17)" />
          <use href="#sky-fir" transform="translate(25 30) scale(.65)" />
          <use href="#sky-fir" transform="translate(39 2) scale(1.23)" />
          <use href="#sky-fir" transform="translate(54 23) scale(.9)" />
          <use href="#sky-fir" transform="translate(67 11) scale(1.1)" />
          <use href="#sky-fir" transform="translate(80 29) scale(.7)" />
        </g>
      </defs>
      <path fill="url(#sky-air)" d="M0 -100H1600V400H0Z" />
      <ellipse cx="967" cy="174" rx="490" ry="305" fill="url(#sky-halo)" />
      <circle cx="967" cy="174" r="51" fill="#fff9d8" />
      <g fill="url(#sky-haze)">
        <path d="M475 92Q655 80 720 84T920 68Q797 90 736 90T475 92M627 100 810 87 756 97Z" />
        <path d="M1030 50Q1274 40 1352 15L1623 0 1550 38 1335 45 1442 33Z" />
        <path d="M621 169Q755 156 809 159T975 152Q853 169 791 166ZM820 187 970 179 1089 184Z" />
        <path d="M965 126Q1125 118 1170 97T1410 80L1240 109 1140 113 1200 119Z" />
      </g>
      <path
        fill="#b27289"
        opacity=".6"
        d="M0 198 538 85 678 153 705 149 765 189 812 171 882 199 915 191 949 209 1012 186 1038 188 1170 134 1600 150V360H0Z"
      />
      <path
        fill="url(#sky-rock)"
        d="M490 246 644 134 675 148 720 134 756 159 782 164 851 215 905 233 1000 270 1200 341H490Z"
      />
      <path
        fill="url(#sky-frost)"
        d="M720 134 756 159 782 164 851 215 807 198 756 169 772 186 733 161 747 180Z"
      />
      <path
        fill="url(#sky-rock)"
        d="M807 291 974 222 1047 191 1090 152 1114 146 1140 120 1160 131 1194 99 1216 94 1262 46 1281 61 1298 96 1325 110 1349 142 1388 117 1411 120 1453 81 1488 114 1508 111 1600 177V355H807Z"
      />
      <path
        fill="url(#sky-frost)"
        d="M900 252 1047 191 1090 152 1114 146 1140 120 1160 131 1194 99 1216 94 1262 46 1239 98 1215 122 1223 119 1187 166 1138 182 1161 157 1111 182 1137 150 1104 163 1074 190 1090 185 1057 206Z"
      />
      <path
        fill="#ffe0b6"
        d="M1186 131 1216 94 1262 46 1244 75 1230 85 1223 102ZM1350 142 1388 117 1411 120 1453 81 1433 113 1402 137 1410 125 1384 134 1352 161 1315 170Z"
      />
      <path
        fill="#aea0bd"
        opacity=".7"
        d="M1262 46 1281 61 1298 96 1325 110 1349 142 1312 119 1328 145 1288 104 1295 126 1273 80 1253 110 1268 69ZM1238 119 1213 165 1165 201 1203 163ZM1453 81 1488 114 1508 111 1562 151 1511 128 1497 134 1466 103 1470 128Z"
      />
      <path
        fill="url(#sky-haze)"
        d="M893 249Q1150 184 1320 183L1560 135 1460 186 1500 183 1280 226Z"
      />
      <path
        fill="#634f7b"
        d="M1600 115 1554 135 1512 143 1441 182 1388 186 1330 204 1289 207 1230 241 1152 248 1052 279 890 319H1600Z"
      />
      <path
        fill="#40436c"
        d="M0 107 411 130 573 195 625 191 712 232 782 237 834 266 914 278 1012 314 1156 358H0Z"
      />
      <path
        fill="#2e365c"
        d="M1600 169 1476 219 1423 226 1299 273 1243 268 1085 312 914 335H1600Z"
      />
      <g fill="#192846">
        <use href="#sky-grove" transform="translate(1515 156) skewY(-28) scale(1.45)" />
        <use href="#sky-grove" transform="translate(1448 203) skewY(-18)" />
        <use href="#sky-grove" transform="translate(1394 219) scale(.73)" />
        <use href="#sky-grove" transform="translate(1347 243) scale(.55)" />
        <use href="#sky-grove" transform="translate(1303 253) scale(.55)" />
        <path d="M1600 176 1498 238 1420 257 1388 269 1280 286 1190 313 1031 347H1600Z" />
        <path d="M0 151 201 231 405 263 545 258 628 275 715 308 845 325 951 383H0Z" />
      </g>
      <path fill="url(#sky-shade)" d="M0 -100H918V400H0Z" />
      <path fill="url(#sky-valley)" d="M0 241H1600V500H0Z" />
      <g fill="#343154">
        <path d="M808 113q11 -3 17 3 4 -8 14 -9 -9 4 -13 13 -7 -6 -18 -7M779 132q6 -3 12 0 5 -5 11 -5 -6 2 -10 8 -7 -4 -13 -3M839 137q7 -2 11 1 4 -6 11 -6 -7 3 -10 9 -5 -4 -12 -4" />
      </g>
    </svg>
  );
}

export function Sky(props: PrototypeProps) {
  const { clock, period, date, current, hours, children } = props;
  return (
    <>
      <section className="sky-home" aria-label="Time and weather">
        <AlpineLight />
        <div className="sky-now">
          <div>{date}</div>
          <div className="sky-clock">
            {clock} <span>{period}</span>
          </div>
          <div className="sky-conditions">
            <current.Icon aria-hidden="true" strokeWidth={1.7} />
            <strong>{current.temp}°</strong>
            {current.label}
          </div>
        </div>
        <SkyHours hours={hours} />
      </section>
      {children}
    </>
  );
}

export function SkyHours({ hours }: Pick<PrototypeProps, "hours">) {
  return (
    <ol className="sky-hours" aria-label="Hourly forecast">
      {hours.map(({ time, temp, Icon, label }) => (
        <li key={time}>
          {time}
          <Icon aria-label={label} strokeWidth={1.8} />
          <strong>{temp}°</strong>
        </li>
      ))}
    </ol>
  );
}
