/* ============================================================
   Настройки квеста ИМИ МПГУ — всё, что можно менять без программирования
   ============================================================ */
/* Номер версии — виден внизу меню. Менять при каждом обновлении вместе с CACHE в sw.js */
const VERSION = "v21 · 11.12";

const CONFIG = {
  // ссылки на финальном экране (первая — главная, выделена)
  links: [
    {title:"Поступление в ИМИ",  sub:"Telegram",  url:"https://t.me/MPGUIMI"},
    {title:"Канал матфака",      sub:"Telegram",  url:"https://t.me/mathmpgu"},
    {title:"Студсовет ИМИ",      sub:"ВКонтакте", url:"https://vk.ru/studsovet_imii"},
    {title:"СТЭМ ИМИ",           sub:"Telegram",  url:"https://t.me/stemsemya"},
    {title:"Футбол ИМИ",         sub:"ВКонтакте", url:"https://vk.ru/mathsoccer"}
  ],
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
