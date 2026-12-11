/* ============================================================
   Настройки квеста ИМИ МПГУ — всё, что можно менять без программирования
   ============================================================ */
/* Номер версии — виден внизу меню. Менять при каждом обновлении вместе с CACHE в sw.js */
const VERSION = "v30 · 11.12";

const CONFIG = {
  // ссылки на финальном экране (первая — главная, выделена)
  links: [
    {title:"Поступление в ИМИ",  sub:"Telegram",  url:"https://t.me/MPGUIMI", img:"img/avatars/mpguimi.webp"},
    {title:"Канал матфака",      sub:"Telegram",  url:"https://t.me/mathmpgu", img:"img/avatars/mathmpgu.webp"},
    {title:"Студсовет ИМИ",      sub:"ВКонтакте", url:"https://vk.ru/studsovet_imii", img:"img/avatars/studsovet.webp"},
    {title:"СТЭМ ИМИ",           sub:"Telegram",  url:"https://t.me/stemsemya", img:"img/avatars/stemsemya.webp"},
    {title:"Футбол ИМИ",         sub:"ВКонтакте", url:"https://vk.ru/mathsoccer", img:"img/avatars/mathsoccer.webp"}
  ],
  // Рейтинг: адрес веб-приложения Google Apps Script (см. tools/rating/README.md). Пусто — рейтинг выключен.
  rankUrl: "https://script.google.com/macros/s/AKfycbzmzTOUmQJuHlHYOcpe5Yv4eSMRsJzeXZ_kGZeaTdALc0tKUAyfd6SAFidQA1LqIs-q/exec",
  hintAfter: 5,                             // подсказка после N неверных ответов
  bonusEnabled: false                       // бонус за путь через сложные задачи (задел)
};

/* Картинки (лежат в папке img/) */
const IMG = {
  imi: "img/logo-imi.webp",
  mpgu: "img/logo-mpgu.webp",
  bld: "img/building.webp",
  hub: "img/map-archipelago.webp",
  m: "img/island-math.webp",
  i: "img/island-informatics.webp",
  l: "img/island-logic.webp",
  fin: "img/summit.webp",
  cover: "img/cover.webp",
  coverWide: "img/cover-wide.webp",   // обложка для планшета и ноутбука
  finWide: "img/summit-wide.webp",    // финал для широких экранов
};

/* Блоки (острова) и пути */
const BLOCKS = [
  {key:"m", title:"Математика",  ico:"∑"},
  {key:"i", title:"Информатика", ico:"</>"},
  {key:"l", title:"Логика",      ico:"?"}
];
const PATHS = {
  easy:{key:"easy", n:3, label:"3 лёгкие",  short:"лёгкие"},
  mid: {key:"mid",  n:2, label:"2 средние", short:"средние"},
  hard:{key:"hard", n:1, label:"1 сложная", short:"сложная"}
};

/* Персонажи-аватарки участников: картинки в img/heroes/<id>.webp */
const HEROES = [
  {id:"pi",     name:"Пи"},
  {id:"inf",    name:"Бесконечность"},
  {id:"tri",    name:"Треугольник"},
  {id:"braces", name:"Скобки"},
  {id:"cursor", name:"Курсор"},
  {id:"robot",  name:"Робот"},
  {id:"ask",    name:"Детектив"},
  {id:"knight", name:"Конь"},
  {id:"bulb",   name:"Лампочка"}
];
const heroImg = id => `img/heroes/${id}.webp`;

/* «1374», «школа 1374», «ГБОУ Школа №1374» → «Школа № 1374» (или полное название из списка школ Москвы) */
const schKey = s => String(s||"").toLowerCase().replace(/ё/g,"е").replace(/[«»"'.,()]/g," ").replace(/\b(гбоу|гаоу|гкоу|гбпоу|гапоу|сош)\b/g," ").replace(/\s+/g," ").trim();
const schNum = s => { const m=String(s||"").match(/\d{1,4}/); return m ? String(parseInt(m[0],10)) : ""; };
function normSchool(raw){
  let s=String(raw||"").replace(/\s+/g," ").trim(); if(!s) return "";
  const list = (typeof SCHOOLS!=="undefined") ? SCHOOLS : [];
  const k=schKey(s), exact=list.find(x=>schKey(x)===k); if(exact) return exact;
  const low=s.toLowerCase().replace(/ё/g,"е"), n=schNum(s);
  if(n){
    const typed=/лице/.test(low)?"Лицей":/гимназ/.test(low)?"Гимназия":/колледж/.test(low)?"Колледж":/(центр образования|\bцо\b)/.test(low)?"Центр образования":"";
    // в списке Москвы есть школа с этим номером — берём её официальное название
    if(!typed || typed==="Лицей" || typed==="Гимназия"){ const hit=list.find(x=>/Школа|Лицей|Гимназия/.test(x) && schNum(x)===n && !/Колледж|ТК|КП|ПК|ФК/.test(x)); if(hit && (!typed || hit.startsWith(typed))) return hit; }
    return `${typed||"Школа"} № ${n}`;
  }
  return s.charAt(0).toUpperCase()+s.slice(1);
}
function suggestSchools(q, max=6){
  const list=(typeof SCHOOLS!=="undefined")?SCHOOLS:[]; const k=schKey(q); if(!k) return [];
  const n=(k.match(/\d+/)||[])[0], words=k.replace(/\d+/g," ").split(" ").filter(w=>w.length>1 && !/^(школа|шк|№|n|лицей|гимназия|колледж)$/.test(w));
  const scored=[];
  for(const x of list){ const xk=schKey(x), xn=schNum(x); let sc=0;
    if(n){ if(xn===n) sc+=100; else if(xn.startsWith(n)) sc+=50-xn.length; else continue; }
    if(words.length){ if(words.every(w=>xk.includes(w))) sc+=20; else continue; }
    if(!n && !words.length) continue;
    scored.push([sc,x]); }
  return scored.sort((a,b)=>b[0]-a[0]||((+schNum(a[1])||9e9)-(+schNum(b[1])||9e9))||a[1].length-b[1].length).slice(0,max).map(x=>x[1]);
}
