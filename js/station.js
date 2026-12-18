/* Общее меню интерактивов станции ИМИ: одинаковое на всех страницах (кроме квеста) */
const STATION_IC = {
  station: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/></svg>',
  map: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 2.6 15.4 0 18M12 3c-2.6 2.6-2.6 15.4 0 18"/></svg>',
  geom: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M12 4 21 19.5H3Z"/></svg>',
  bulls: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="4" y="4" width="4.5" height="4.5" rx="1"/><rect x="9.75" y="4" width="4.5" height="4.5" rx="1"/><rect x="15.5" y="4" width="4.5" height="4.5" rx="1"/><rect x="4" y="9.75" width="4.5" height="4.5" rx="1"/><rect x="9.75" y="9.75" width="4.5" height="4.5" rx="1"/><rect x="15.5" y="9.75" width="4.5" height="4.5" rx="1"/><rect x="4" y="15.5" width="4.5" height="4.5" rx="1"/><rect x="9.75" y="15.5" width="4.5" height="4.5" rx="1"/><rect x="15.5" y="15.5" width="4.5" height="4.5" rx="1"/></svg>'
};
const STATION_ITEMS = [
  ['station', 'station.html', 'Все интерактивы', 'станция ИМИ'],
  ['map', 'globus.html', 'Карта и глобус', 'как летают самолёты'],
  ['geom', 'globus.html#geom', 'Три геометрии', 'плоскость, шар, седло'],
  ['bulls', 'bulls.html', 'Быки и коровы', 'угадай число']
];
function stationNav(cur){
  return '<div class="dr-sec"><h3>Станция ИМИ</h3>' + STATION_ITEMS.map(([k, href, t, sub]) =>
    `<a class="dr-item st-nav${k === cur ? ' cur' : ''}" href="${href}"${k === cur ? ' aria-current="page"' : ''}><span class="st-ic st-${k}">${STATION_IC[k]}</span><span class="st-tx"><b>${t}</b><small>${sub}</small></span>${k === cur ? '<em>сейчас</em>' : ''}</a>`).join('') + '</div>';
}
