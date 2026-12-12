/**
 * Рейтинг квеста ИМИ — Google Apps Script.
 * Вставить в Таблицу: Расширения → Apps Script, заменить всё этим кодом, Развернуть → Веб-приложение.
 * Колонка «Скрыть» — галочка убирает строку с экрана. Грубые имена скрываются сами. Повторные прохождения в рейтинг не идут.
 * Храним имя, фамилию, школу, героя, время и тропы. На экран рейтинга уходят имя, фамилия и школа. После форума (20.12.2026) все данные удаляются: функция cleanup().
 */
const SHEET = "Результаты";
const HEAD = ["id","Имя","Герой","Старт","Финиш","Секунд","Тропы","Ошибок","Записано","Фамилия","Школа","Скрыть"];
const HIDE_COL = 12;                 // колонка L: галочка «Скрыть» — строка пропадает с экрана рейтинга
const ADMIN_KEY = "ЗАМЕНИТЬ";        // секрет для board.html?admin=… (в живом скрипте стоит настоящий)

function sheet_() {
  const ss = SpreadsheetApp.openById("1dBnHXcoSuMui68Su1vzfUHCBFx63v7vzJEoyluudYwU");
  let sh = ss.getSheetByName(SHEET);
  if (!sh) { sh = ss.insertSheet(SHEET); sh.appendRow(HEAD); sh.setFrozenRows(1); }
  else if (sh.getLastColumn() < HEAD.length) {
    sh.getRange(1, 1, 1, HEAD.length).setValues([HEAD]);
    if (sh.getLastRow() > 1) sh.getRange(2, HIDE_COL, sh.getLastRow() - 1, 1).insertCheckboxes();
  }
  return sh;
}

function doPost(e) {
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const d = JSON.parse(e.postData.contents);
    const sh = sheet_();
    const ids = sh.getRange(1, 1, sh.getLastRow(), 1).getValues().flat();
    if (ids.indexOf(String(d.id)) === -1) {
      const clean = (s, n) => String(s == null ? "" : s).replace(/^[=+\-@]/, "'").slice(0, n || 40);
      sh.appendRow([clean(d.id), clean(d.name), clean(d.ava),
        d.start ? new Date(Number(d.start)) : "", new Date(Number(d.finish)),
        Number(d.sec) || "", clean(d.paths), Number(d.errors) || 0, new Date(), clean(d.surname), clean(normSchool_(d.school), 60), false]);
      const row = sh.getLastRow();
      sh.getRange(row, HIDE_COL).insertCheckboxes().setValue(isRude_(d.name, d.surname, d.school));   // грубое — сразу скрыто
    }
    return out_({ok: true});
  } finally { lock.releaseLock(); }
}

function rows_() {
  const v = sheet_().getDataRange().getValues().slice(1);
  const today = Utilities.formatDate(new Date(), "Europe/Moscow", "yyyy-MM-dd");
  const all = v.filter(r => r[4] && Utilities.formatDate(new Date(r[4]), "Europe/Moscow", "yyyy-MM-dd") === today)
          .map(r => ({id: String(r[0]), name: r[1], ava: r[2], sec: Number(r[5]) || 0, paths: String(r[6]), finish: new Date(r[4]).getTime(),
                         fam: String(r[9] || "").trim(), school: normSchool_(r[10]), hidden: r[HIDE_COL - 1] === true || isRude_(r[1], r[9], r[10])}))
          .sort((a, b) => a.finish - b.finish);
  // один человек — одно место: берём первую попытку с каждого телефона и для каждого «имя+фамилия+школа»
  const devs = {}, people = {};
  return all.filter(r => {
    const dev = r.id.split("-")[0];
    const person = (String(r.name) + " " + r.fam + " " + schoolKey_(r.school)).toLowerCase().replace(/ё/g, "е").replace(/\s+/g, " ").trim();
    if (devs[dev] || people[person]) return false;
    devs[dev] = people[person] = true; return true;
  }).filter(r => !r.hidden);   // скрытая первая попытка не открывает дорогу повторной
}

function doGet(e) {
  const p = e.parameter || {};
  if (p.hide) {                                   // быстрое скрытие с экрана рейтинга: board.html?admin=…
    if (p.key !== ADMIN_KEY) return out_({ok: false});
    const sh = sheet_(), ids = sh.getRange(1, 1, sh.getLastRow(), 1).getValues().flat();
    const i = ids.indexOf(String(p.hide));
    if (i > 0) sh.getRange(i + 1, HIDE_COL).insertCheckboxes().setValue(true);
    return out_({ok: i > 0});
  }
  const rows = rows_();
  const ranked = rows.filter(r => r.sec > 0).sort((a, b) => a.sec - b.sec);
  if (p.place) {
    const i = ranked.findIndex(r => r.id === p.place), me = ranked[i];
    const fmt = r => ({name: (r.name + " " + r.fam).trim(), school: r.school, ava: r.ava, sec: r.sec});
    let sch = null;
    if (me && me.school) {
      const k = schoolKey_(me.school), mates = ranked.filter(r => schoolKey_(r.school) === k);
      sch = {school: me.school, n: mates.length, place: mates.findIndex(r => r.id === me.id) + 1, best: fmt(mates[0])};
    }
    return out_({place: i < 0 ? 0 : i + 1, total: ranked.length, top: ranked.slice(0, 3).map(fmt), school: sch});
  }
  const hard = rows.filter(r => r.paths === "hard,hard,hard");
  return out_({
    total: rows.length,
    top: ranked.slice(0, 60).map(r => ({id: r.id, name: (r.name + " " + r.fam).trim(), school: r.school, ava: r.ava, sec: r.sec, paths: r.paths})),
    hard: hard.length,
    last: rows.sort((a, b) => b.finish - a.finish).slice(0, 6).map(r => ({id: r.id, name: (r.name + " " + r.fam).trim(), school: r.school, ava: r.ava})),
    schools: schools_(rows)
  });
}

function schoolKey_(k) {
  const num = (String(k || "").match(/\d+/) || [])[0];
  return num ? "#" + num : String(k || "").toLowerCase().replace(/ё/g, "е").replace(/[«»"]/g, "");
}

function schools_(rows) {
  const m = {};
  rows.forEach(r => { const k = r.school; if (!k) return;
    const num = (k.match(/\d+/) || [])[0];
    const key = num ? "#" + num : k.toLowerCase().replace(/ё/g, "е").replace(/[«»"]/g, "");
    if (!m[key]) m[key] = {school: k, n: 0};
    if (/^Школа /.test(m[key].school) && !/^Школа /.test(k)) m[key].school = k;   // «Лицей № 1535» важнее «Школа № 1535»
    m[key].n++; });
  return Object.values(m).sort((a, b) => b.n - a.n).slice(0, 6);
}

function normSchool_(raw) {
  let s = String(raw || "").replace(/\s+/g, " ").trim(); if (!s) return "";
  if (/^(Школа|Лицей|Гимназия|Колледж|Центр образования)\s/.test(s) && (/№/.test(s) || !/\d/.test(s))) return s;   // уже нормализовано на сайте
  const low = s.toLowerCase().replace(/ё/g, "е");
  const m = low.match(/\d{1,4}/);
  if (m) {
    const t = /лице/.test(low) ? "Лицей" : /гимназ/.test(low) ? "Гимназия" : /колледж/.test(low) ? "Колледж" : /(центр образования|\bцо\b)/.test(low) ? "Центр образования" : "Школа";
    return t + " № " + parseInt(m[0], 10);
  }
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// Фильтр грубых слов: нормализуем (латиница-двойники, цифры, разделители) и ищем корни
function isRude_(...parts){
  const raw = parts.join(" ").toLowerCase();
  if (/(fuck|shit|bitch|cunt|dick|porn|nigg|whore|slut|asshole)/.test(raw.replace(/[^a-z]/g,""))) return true;
  // 1) латиница-двойники (xyй, 3алупа)  2) транслит (pizda, blyat, huy)
  const homo = {z:"з",a:"а",b:"в",c:"с",e:"е",h:"н",k:"к",m:"м",o:"о",p:"р",t:"т",x:"х",y:"у",u:"и","0":"о","3":"з","4":"ч","6":"б","@":"а","$":"с","ё":"е"};
  const tr = {a:"а",b:"б",v:"в",g:"г",d:"д",e:"е",z:"з",i:"и",j:"й",k:"к",l:"л",m:"м",n:"н",o:"о",p:"п",r:"р",s:"с",t:"т",u:"у",f:"ф",h:"х",c:"ц",y:"ы",x:"х",w:"в",q:"к","0":"о","3":"з","4":"ч","6":"б","@":"а","$":"с","ё":"е"};
  const fix = t => t.replace(/ya/g,"я").replace(/yu/g,"ю").replace(/yo/g,"е").replace(/zh/g,"ж").replace(/ch/g,"ч").replace(/sh/g,"ш").replace(/kh/g,"х");
  const strong = /(х[уy][йяеиюы]|пи[зс]д|бля|[её]бан|[её]бат|[её]бл[аои]|[её]бну|[её]бу[тч]|у[её]б|залуп|гандон|пид[оа]р|шлюх|муда[кч]|манда\b)/;
  const word = /(^|\s)((за|на|вы|по|от|отъ|раз|пере|до|при|про|об)?[её]б(а|у|л|н|и|о|е|ё)\S*|сук[аи]|сучк\S*|хер|херн\S*|жоп\S*|говн\S*|срать|чмо|дебил\S*|идиот\S*|урод\S*|даун\S*|долбо\S*|дроч\S*|нацист\S*|гитлер\S*|секс\S*|порн\S*)(\s|$)/;
  for (const t of [raw.replace(/[a-z0-9@$ё]/g, ch => homo[ch] || ch), fix(raw).replace(/[a-z0-9@$ё]/g, ch => tr[ch] || ch)]) {
    const words = t.replace(/[^а-я]+/g," ").trim(), glued = words.replace(/ /g,"");
    if (strong.test(glued) || strong.test(words) || word.test(words)) return true;
  }
  return false;
}

function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/** Удаляет все результаты (оставляет заголовок). Запустить вручную после форума или поставить триггер. */
function cleanup() {
  const sh = sheet_();
  if (sh.getLastRow() > 1) sh.deleteRows(2, sh.getLastRow() - 1);
}
