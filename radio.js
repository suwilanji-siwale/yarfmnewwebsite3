"use strict";

const byId = (id) => document.getElementById(id);
const asset = (name) => "assets/" + name;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function options(group, values, onSelect, makeContent) {
  const buttons = new Map();
  for (const value of values) {
    const button = element("button", "", makeContent ? "" : value);
    button.type = "button";
    button.setAttribute("aria-pressed", "false");
    if (makeContent) makeContent(button, value);
    button.addEventListener("click", () => onSelect(value));
    buttons.set(value, button);
    group.append(button);
  }
  return (selected) => {
    for (const [value, button] of buttons) {
      button.setAttribute("aria-pressed", String(value === selected));
    }
  };
}

const menu = document.querySelector(".menu-button");
const navigation = byId("navigation");

function setMenu(open) {
  menu.setAttribute("aria-expanded", String(open));
  navigation.classList.toggle("is-open", open);
}
menu.addEventListener("click", () => setMenu(menu.getAttribute("aria-expanded") !== "true"));
navigation.addEventListener("click", (event) => {
  if (event.target.closest("a")) setMenu(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
    setMenu(false);
    menu.focus();
  }
});

const days = Object.keys(station.schedule);
const stationClock = new Intl.DateTimeFormat("en-ZM", {
  timeZone: "Africa/Lusaka",
  weekday: "long",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function onAir(date = new Date()) {
  const parts = Object.fromEntries(stationClock.formatToParts(date).map((part) => [part.type, part.value]));
  const time = parts.hour + ":" + parts.minute;
  const previousDay = days[(days.indexOf(parts.weekday) + 6) % 7];
  const day = time < station.schedule[parts.weekday][0].start ? previousDay : parts.weekday;
  const show = station.schedule[day].findLast((entry) => entry.start <= time) ?? station.schedule[day].at(-1);
  return { day, show };
}

const scheduleGrid = byId("schedule-grid");
const formatTime = (show) => show.start + "–" + show.end;
let current = onAir();
let selectedDay = current.day;
let followingToday = true;

const selectDay = options(byId("day-tabs"), days, (day) => {
  followingToday = day === current.day;
  selectedDay = day;
  renderSchedule();
}, (button, day) => {
  button.setAttribute("aria-label", day);
  button.append(element("span", "day-full", day), element("span", "day-short", day.slice(0, 3)));
});

function showCard(show) {
  const card = element("article", "show-card");
  const art = element("div", "show-art");
  if (show.image) {
    const image = element("img");
    image.src = asset(show.image);
    image.alt = "";
    image.loading = "lazy";
    art.append(image);
  } else {
    art.classList.add("show-mark");
    art.append(document.querySelector(".player-art .equalizer").cloneNode(true));
  }

  if (selectedDay === current.day && show === current.show) {
    card.classList.add("is-current");
    art.append(element("span", "on-air-chip", "On air now"));
  }

  const copy = element("div", "show-copy");
  copy.append(element("p", "show-times", formatTime(show)), element("h3", "", show.title));
  if (show.host) copy.append(element("p", "show-host", show.host));
  card.append(art, copy);
  return card;
}

function renderSchedule() {
  selectDay(selectedDay);
  scheduleGrid.replaceChildren(...station.schedule[selectedDay].map(showCard));
}

function showCurrentProgram() {
  byId("current-show").textContent = current.show.title;
  byId("current-time").textContent = formatTime(current.show) + " CAT";
}

showCurrentProgram();
renderSchedule();
window.setInterval(() => {
  const next = onAir();
  if (next.day === current.day && next.show === current.show) return;
  current = next;
  if (followingToday) selectedDay = current.day;
  showCurrentProgram();
  renderSchedule();
}, 15000);

const audio = byId("radio");
const player = byId("player");
const playerStatus = byId("player-state");
const playerFallback = byId("player-fallback");
const playControls = document.querySelectorAll("[data-play]");
const volume = byId("volume");
const mute = byId("mute");
let wantsAudio = false;
let playbackAttempt = 0;
let connectionTimeout;

function playerState(state, message) {
  player.classList.toggle("is-playing", state === "playing");
  playerStatus.textContent = message;
  playerFallback.hidden = state !== "error";

  for (const control of playControls) {
    control.dataset.playing = String(wantsAudio);
    const label = control.querySelector("[data-play-label]");
    if (label) label.textContent = wantsAudio ? "Stop live" : "Listen live";
    else control.setAttribute("aria-label", wantsAudio ? "Stop YAR FM live" : "Play YAR FM live");
  }
}

function stopAudio(state, message) {
  wantsAudio = false;
  playbackAttempt += 1;
  window.clearTimeout(connectionTimeout);
  audio.pause();
  audio.load();
  playerState(state, message);
}

function failAudio() {
  stopAudio("error", "Stream unavailable");
}

function waitForAudio(message) {
  playerState("loading", message);
  window.clearTimeout(connectionTimeout);
  connectionTimeout = window.setTimeout(failAudio, 15000);
}

async function toggleAudio(event) {
  event.preventDefault();
  if (wantsAudio) {
    stopAudio("idle", "Live radio");
    return;
  }

  wantsAudio = true;
  const attempt = ++playbackAttempt;
  waitForAudio("Connecting…");
  try {
    await audio.play();
  } catch {
    if (attempt === playbackAttempt && wantsAudio) failAudio();
  }
}

for (const control of playControls) control.addEventListener("click", toggleAudio);
audio.addEventListener("playing", () => {
  if (!wantsAudio) return;
  window.clearTimeout(connectionTimeout);
  playerState("playing", "Playing live");
});
audio.addEventListener("waiting", () => {
  if (wantsAudio) waitForAudio("Buffering…");
});
audio.addEventListener("error", () => {
  if (wantsAudio) failAudio();
});
audio.addEventListener("ended", () => {
  if (wantsAudio) failAudio();
});
audio.addEventListener("pause", () => {
  if (wantsAudio && !audio.ended && !audio.error) stopAudio("idle", "Live radio");
});
audio.volume = Number(volume.value) / 100;
volume.addEventListener("input", () => {
  audio.volume = Number(volume.value) / 100;
  audio.muted = false;
});
mute.addEventListener("click", () => {
  if (audio.volume === 0) {
    audio.volume = 0.8;
    audio.muted = false;
  } else {
    audio.muted = !audio.muted;
  }
});
audio.addEventListener("volumechange", () => {
  volume.value = Math.round(audio.volume * 100);
  const isMuted = audio.muted || audio.volume === 0;
  mute.setAttribute("aria-pressed", String(isMuted));
  mute.setAttribute("aria-label", isMuted ? "Unmute radio" : "Mute radio");
});

const profile = byId("profile");
function teamCard(person) {
  const [name, role, picture, bio, social] = person;
  const button = element("button", "team-card");
  button.type = "button";
  button.setAttribute("aria-haspopup", "dialog");
  const image = element("img");
  image.src = asset(picture + ".webp");
  image.alt = "";
  image.loading = "lazy";

  const caption = element("span", "team-caption");
  caption.append(element("span", "team-name", name), element("span", "team-role", role));
  button.append(image, caption);

  button.addEventListener("click", () => {
    byId("profile-name").textContent = name;
    byId("profile-role").textContent = role;
    byId("profile-bio").textContent = bio;
    byId("profile-image").src = image.src;
    const link = byId("profile-link");
    link.hidden = !social;
    if (social) link.href = social;
    else link.removeAttribute("href");
    profile.showModal();
  });
  return button;
}

const teamToggle = byId("toggle-team");
const moreTeam = byId("more-team");
byId("featured-team").replaceChildren(...station.team.slice(0, 4).map(teamCard));
teamToggle.addEventListener("click", () => {
  const expand = moreTeam.hidden;
  if (expand && moreTeam.childElementCount === 0) {
    moreTeam.replaceChildren(...station.team.slice(4).map(teamCard));
  }
  moreTeam.hidden = !expand;
  teamToggle.setAttribute("aria-expanded", String(expand));
  teamToggle.textContent = expand ? "Show featured team" : "View full team";
});

const galleryGrid = byId("gallery-grid");
const edition = byId("gallery-edition");
const lightbox = byId("lightbox");
let category = "On Air";
let photoIndex = 0;

const selectCategory = options(byId("gallery-categories"), Object.keys(station.gallery), (value) => {
  category = value;
  renderGallery();
});

function collection() {
  return station.gallery[category][edition.value];
}

function showPhoto(index) {
  const images = collection();
  photoIndex = (index + images.length) % images.length;
  const image = byId("lightbox-image");
  image.src = asset(images[photoIndex]);
  image.alt = "YAR FM " + category.toLowerCase() + " gallery photo " + (photoIndex + 1);
  byId("lightbox-title").textContent = category + " · " + edition.options[edition.selectedIndex].text;
  byId("photo-count").textContent = (photoIndex + 1) + " of " + images.length;
}

function renderGallery() {
  selectCategory(category);
  const tiles = collection().map((filename, index) => {
    const button = element("button", "gallery-tile");
    button.type = "button";
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-label", "View " + category.toLowerCase() + " photo " + (index + 1));

    const image = element("img");
    image.src = asset(filename);
    image.alt = "";
    image.loading = "lazy";
    button.append(image);

    button.addEventListener("click", () => {
      showPhoto(index);
      lightbox.showModal();
    });
    return button;
  });
  galleryGrid.replaceChildren(...tiles);
  byId("gallery-status").textContent = tiles.length + " photos in " + category;
}

edition.addEventListener("change", renderGallery);
byId("previous-photo").addEventListener("click", () => showPhoto(photoIndex - 1));
byId("next-photo").addEventListener("click", () => showPhoto(photoIndex + 1));
lightbox.addEventListener("keydown", (event) => {
  if (event.key === "ArrowLeft") showPhoto(photoIndex - 1);
  if (event.key === "ArrowRight") showPhoto(photoIndex + 1);
});

for (const dialog of [profile, lightbox]) {
  dialog.querySelector("[data-close]").addEventListener("click", () => dialog.close());
}
renderGallery();
